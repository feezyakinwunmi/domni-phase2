import { after } from "next/server";
import { Resend } from "resend";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseEventDetails } from "@/lib/event-details";
import { formatDate, formatNaira, formatTime } from "@/lib/format";
import {
  alertsPaused,
  BATCH_PAUSE_MS,
  BATCH_SIZE,
  emailAlertsConfigured,
  JOB_LOCK_MS,
  MAX_ANNOUNCEMENTS_PER_ORGANIZER_PER_DAY,
  RUN_BUDGET_MS,
  whatsappAlertsEnabled,
} from "@/lib/alerts/config";
import { alertTablesReady } from "@/lib/alerts/tables";
import { buildAlertEmail, type AlertEventInfo } from "@/lib/alerts/email";
import { sendWhatsappAlert } from "@/lib/alerts/whatsapp";
import {
  CATEGORY_OPTIONS,
  CITY_OPTIONS,
  eventCategoryKey,
  eventCityKeys,
  mostSpecificCityKey,
  labelForKey,
} from "@/lib/alerts/options";

/* ==========================================================================
 * NEW-EVENT ALERTS: SENDING
 *
 * HOW IT FLOWS
 *
 *   Organizer publishes an event (lib/actions/events.ts → setEventStatus)
 *     │
 *     ├─ queueEventAlert()   creates ONE event_alert_jobs row for the event.
 *     │                      Its UNIQUE eventId means an event is announced
 *     │                      at most once, even if it's unpublished and
 *     │                      published again.
 *     │
 *     └─ after the response is sent (Next's after()), runDueAlertJobs()
 *        works through the job in batches of 100 people:
 *
 *          1. find the next 100 ACTIVE subscribers who match the event
 *             (their city + kind of event), ordered by id, after the
 *             job's cursor
 *          2. CLAIM a delivery row for each (event, person, channel).
 *             The UNIQUE index refuses rows that already exist, so a
 *             person who was already sent this alert is skipped, even if
 *             two workers run at the same moment
 *          3. send the claimed emails in ONE Resend batch call
 *          4. mark each delivery SENT or FAILED, move the cursor on
 *
 *        After ~45 seconds it stops and leaves the rest. The cron route
 *        (app/api/cron/event-alerts) and the next publish both pick up
 *        unfinished jobs, so a big list just takes a few runs.
 *
 * NEVER-TWICE GUARANTEE
 *   A delivery row is claimed BEFORE the email goes out. If the server
 *   dies between the claim and the send, that person misses this one
 *   alert, but nobody ever gets the same alert twice.
 *
 * Server-only.
 * ========================================================================== */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* --------------------------------------------------------------------------
 * Step 0: is this event allowed to be announced?
 * ------------------------------------------------------------------------ */

/** The event fields the alert needs. */
const eventSelect = {
  id: true,
  title: true,
  slug: true,
  venue: true,
  coverImage: true,
  startsAt: true,
  status: true,
  details: true,
  organizerId: true,
  sections: { select: { ticketTypes: { select: { priceKobo: true } } } },
} satisfies Prisma.EventSelect;

type AlertEvent = Prisma.EventGetPayload<{ select: typeof eventSelect }>;

/** Why an event can't be announced right now, or null when it can. */
function whyNotAnnounce(event: AlertEvent): string | null {
  if (event.status !== "PUBLISHED") return "event is not published";
  if (event.startsAt.getTime() <= Date.now()) return "event has already started";
  if (!parseEventDetails(event.details).announceToSubscribers) return "organizer switched announcements off";
  return null;
}

/* --------------------------------------------------------------------------
 * Step 1: create the job when an event is published.
 * ------------------------------------------------------------------------ */

/**
 * Called right after an event is set to PUBLISHED. Creates the event's
 * one-and-only alert job, if the event qualifies. Returns true when there
 * is a job worth running. Never throws: alerts must never stop an event
 * from being published.
 */
export async function queueEventAlert(eventId: string): Promise<boolean> {
  try {
    if (!(await alertTablesReady())) return false;

    const event = await prisma.event.findUnique({ where: { id: eventId }, select: eventSelect });
    if (!event || whyNotAnnounce(event)) return false;

    // Already announced (or skipped) before? Then never again.
    const existing = await prisma.eventAlertJob.findUnique({ where: { eventId }, select: { id: true } });
    if (existing) return false;

    // Flood guard: an organizer can announce only a few events a day.
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await prisma.eventAlertJob.count({
      where: { createdAt: { gte: since }, status: { not: "SKIPPED" }, event: { organizerId: event.organizerId } },
    });
    const overLimit = recent >= MAX_ANNOUNCEMENTS_PER_ORGANIZER_PER_DAY;

    await prisma.eventAlertJob.create({
      data: {
        eventId,
        status: overLimit ? "SKIPPED" : "PENDING",
        note: overLimit ? `organizer already announced ${recent} events in the last 24 hours` : null,
        finishedAt: overLimit ? new Date() : null,
      },
    });
    return !overLimit;
  } catch (err) {
    // P2002: another request created the job a moment ago. That's fine.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return false;
    console.error("[domnine] couldn't queue event alert", err);
    return false;
  }
}

/**
 * The one call the publish actions make. Queues the event's alert job and,
 * if there is one, starts sending AFTER the organizer's page has already
 * responded, so publishing never waits on email. Never throws.
 */
export async function announceNewlyPublishedEvent(eventId: string): Promise<void> {
  const queued = await queueEventAlert(eventId);
  if (!queued) return;
  try {
    after(() => runDueAlertJobs().then(() => undefined));
  } catch (err) {
    // after() only works inside a request. The cron route will send it instead.
    console.error("[domnine] couldn't start alert sending now; cron will pick it up", err);
  }
}

/* --------------------------------------------------------------------------
 * Step 2: run jobs.
 * ------------------------------------------------------------------------ */

/**
 * Works through every unfinished job, oldest first, until the time budget
 * runs out. Used by after() on publish and by the cron route. Never throws.
 */
export async function runDueAlertJobs(budgetMs = RUN_BUDGET_MS): Promise<{ jobs: number; sent: number }> {
  const deadline = Date.now() + budgetMs;
  let jobs = 0;
  let sent = 0;

  try {
    if (alertsPaused() || !emailAlertsConfigured() || !(await alertTablesReady())) return { jobs, sent };

    while (Date.now() < deadline) {
      const job = await prisma.eventAlertJob.findFirst({
        where: {
          status: { in: ["PENDING", "SENDING"] },
          OR: [{ lockedUntil: null }, { lockedUntil: { lt: new Date() } }],
        },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      if (!job) break;

      const result = await runJob(job.id, deadline);
      if (result === "locked") break; // someone else took it; let them work
      jobs++;
      sent += result;
    }
  } catch (err) {
    console.error("[domnine] alert run failed", err);
  }
  return { jobs, sent };
}

/** Runs one job until it is done or the deadline passes. Returns emails sent. */
async function runJob(jobId: string, deadline: number): Promise<number | "locked"> {
  // Take the lock atomically: only one worker can flip lockedUntil forward.
  const now = new Date();
  const claimed = await prisma.eventAlertJob.updateMany({
    where: {
      id: jobId,
      status: { in: ["PENDING", "SENDING"] },
      OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
    },
    data: { status: "SENDING", lockedUntil: new Date(now.getTime() + JOB_LOCK_MS) },
  });
  if (claimed.count !== 1) return "locked";

  const job = await prisma.eventAlertJob.findUniqueOrThrow({ where: { id: jobId } });
  const event = await prisma.event.findUnique({ where: { id: job.eventId }, select: eventSelect });

  // The event may have changed since it was published.
  const reason = event ? whyNotAnnounce(event) : "event was deleted";
  if (!event || reason) {
    await prisma.eventAlertJob.update({
      where: { id: jobId },
      data: { status: "SKIPPED", note: reason, lockedUntil: null, finishedAt: new Date() },
    });
    return 0;
  }

  const info = eventInfo(event);
  const details = parseEventDetails(event.details);
  const cityKeys = eventCityKeys(details.city, event.venue);
  const categoryKey = eventCategoryKey(details.category);
  const withWhatsapp = whatsappAlertsEnabled();

  let cursor = job.cursor;
  let sentTotal = 0;

  while (Date.now() < deadline) {
    // Keep the lock fresh while we work.
    await prisma.eventAlertJob.update({
      where: { id: jobId },
      data: { lockedUntil: new Date(Date.now() + JOB_LOCK_MS) },
    });

    const people = await prisma.alertSubscriber.findMany({
      where: { ...matchingWhere(cityKeys, categoryKey), ...(cursor ? { id: { gt: cursor } } : {}) },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      select: { id: true, email: true, token: true, cities: true, categories: true, whatsappOptIn: true, whatsappNumber: true },
    });

    if (people.length === 0) {
      await prisma.eventAlertJob.update({
        where: { id: jobId },
        data: { status: "DONE", lockedUntil: null, finishedAt: new Date() },
      });
      return sentTotal;
    }

    const { sent, failed } = await sendBatch(event.id, info, people, withWhatsapp);
    sentTotal += sent;
    cursor = people[people.length - 1].id;

    await prisma.eventAlertJob.update({
      where: { id: jobId },
      data: { cursor, sentCount: { increment: sent }, failedCount: { increment: failed } },
    });

    await sleep(BATCH_PAUSE_MS);
  }

  // Out of time: release the lock so the next run carries on from the cursor.
  await prisma.eventAlertJob.update({ where: { id: jobId }, data: { lockedUntil: null } });
  return sentTotal;
}

/* --------------------------------------------------------------------------
 * Who matches an event?
 *
 *   CITY      they follow "anywhere" (empty list), OR they follow one of
 *             the event's cities. An event whose city we can't tell only
 *             goes to "anywhere" people.
 *   KIND      they follow every kind (empty list), OR they follow this
 *             event's kind. An event with no kind set only goes to
 *             "every kind" people.
 * ------------------------------------------------------------------------ */

function matchingWhere(cityKeys: string[], categoryKey: string): Prisma.AlertSubscriberWhereInput {
  return {
    status: "ACTIVE",
    AND: [
      cityKeys.length
        ? { OR: [{ cities: { isEmpty: true } }, { cities: { hasSome: cityKeys } }] }
        : { cities: { isEmpty: true } },
      categoryKey
        ? { OR: [{ categories: { isEmpty: true } }, { categories: { has: categoryKey } }] }
        : { categories: { isEmpty: true } },
    ],
  };
}

/* --------------------------------------------------------------------------
 * Step 3: send one batch.
 * ------------------------------------------------------------------------ */

type Person = {
  id: string;
  email: string;
  token: string;
  cities: string[];
  categories: string[];
  whatsappOptIn: boolean;
  whatsappNumber: string | null;
};

async function sendBatch(eventId: string, info: AlertEventInfo, people: Person[], withWhatsapp: boolean) {
  let sent = 0;
  let failed = 0;

  // CLAIM first. Rows that already exist are skipped by the UNIQUE index,
  // and only the rows WE inserted come back, so only those get an email.
  const claimed = await prisma.alertDelivery.createManyAndReturn({
    data: people.map((p) => ({ eventId, subscriberId: p.id, channel: "EMAIL" })),
    skipDuplicates: true,
    select: { id: true, subscriberId: true },
  });

  if (claimed.length) {
    const byId = new Map(people.map((p) => [p.id, p]));
    const rows = claimed.map((c) => ({ delivery: c.id, person: byId.get(c.subscriberId)! }));
    const emails = rows.map(({ person }) => buildAlertEmail(person.email, person.token, info, followingLine(person)));

    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      // permissive: one bad address doesn't sink the other 99.
      // idempotencyKey: if this exact call is retried, Resend won't send twice.
      const { data, error } = await resend.batch.send(emails, {
        batchValidation: "permissive",
        idempotencyKey: `event-alert-${eventId}-${rows[0].delivery}`,
      });

      if (error || !data) {
        console.error("[domnine] alert batch failed", error);
        await markDeliveries(rows.map((r) => r.delivery), "FAILED", String(error?.message ?? "batch failed").slice(0, 300));
        failed += rows.length;
      } else {
        const failedIdx = new Map((data.errors ?? []).map((e) => [e.index, e.message]));
        const okIds = rows.filter((_, i) => !failedIdx.has(i)).map((r) => r.delivery);
        await markDeliveries(okIds, "SENT");
        for (const [i, message] of failedIdx) {
          await markDeliveries([rows[i].delivery], "FAILED", message.slice(0, 300));
        }
        sent += okIds.length;
        failed += failedIdx.size;
      }
    } catch (err) {
      console.error("[domnine] alert batch failed", err);
      await markDeliveries(rows.map((r) => r.delivery), "FAILED", "batch request threw");
      failed += rows.length;
    }
  }

  // WhatsApp, only when switched on and only for people who ticked it.
  if (withWhatsapp) {
    const waPeople = people.filter((p) => p.whatsappOptIn && p.whatsappNumber);
    if (waPeople.length) {
      const waClaimed = await prisma.alertDelivery.createManyAndReturn({
        data: waPeople.map((p) => ({ eventId, subscriberId: p.id, channel: "WHATSAPP" })),
        skipDuplicates: true,
        select: { id: true, subscriberId: true },
      });
      const byId = new Map(waPeople.map((p) => [p.id, p]));
      for (const c of waClaimed) {
        const p = byId.get(c.subscriberId)!;
        const problem = await sendWhatsappAlert({
          to: p.whatsappNumber!,
          title: info.title,
          when: info.when,
          venue: info.venue,
          slug: info.slug,
        });
        await markDeliveries([c.id], problem ? "FAILED" : "SENT", problem ?? undefined);
      }
    }
  }

  return { sent, failed };
}

async function markDeliveries(ids: string[], status: "SENT" | "FAILED", error?: string) {
  if (!ids.length) return;
  await prisma.alertDelivery.updateMany({
    where: { id: { in: ids } },
    data: { status, error: error ?? null, sentAt: status === "SENT" ? new Date() : null },
  });
}

/* --------------------------------------------------------------------------
 * Text helpers
 * ------------------------------------------------------------------------ */

/** The event details every alert shows. */
function eventInfo(event: AlertEvent): AlertEventInfo {
  const details = parseEventDetails(event.details);
  const prices = event.sections.flatMap((s) => s.ticketTypes.map((t) => t.priceKobo));
  const lowest = prices.length ? Math.min(...prices) : 0;
  const cityKeys = eventCityKeys(details.city, event.venue);
  // The organizer's own words win; otherwise name the most specific place
  // we found in the venue (Epe over Lagos), so the subject line feels local.
  const labelKey = mostSpecificCityKey(cityKeys);

  return {
    title: event.title,
    slug: event.slug,
    when: `${formatDate(event.startsAt)} · ${formatTime(event.startsAt)}`,
    venue: event.venue || "Venue to be announced",
    priceLine: prices.every((p) => p === 0) ? "Free" : lowest === 0 ? "Free and paid tickets" : `From ${formatNaira(lowest)}`,
    coverImage: event.coverImage,
    cityLabel: details.city || (labelKey ? labelForKey(labelKey, CITY_OPTIONS) : ""),
    categoryLabel: details.category || "",
  };
}

/** "You're getting this because you follow events in Lagos, Epe · Music & concerts." */
export function followingLine(p: { cities: string[]; categories: string[] }) {
  const where = p.cities.length ? p.cities.map((k) => labelForKey(k, CITY_OPTIONS)).join(", ") : "anywhere";
  const what = p.categories.length ? p.categories.map((k) => labelForKey(k, CATEGORY_OPTIONS)).join(", ") : "every kind of event";
  return `You're getting this because you follow ${what} in ${where} on Domnine.`;
}

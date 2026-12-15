import { prisma } from "@/lib/prisma";
import { parseEventDetails } from "@/lib/event-details";
import { CATEGORY_OPTIONS, CITY_OPTIONS, toKey, type AlertOption } from "@/lib/alerts/options";
import { alertTablesReady } from "@/lib/alerts/tables";

/* ==========================================================================
 * NEW-EVENT ALERTS: READS FOR THE PAGES
 *
 * Server-only.
 * ========================================================================== */

/**
 * The choices for the sign-up form: the preset cities and kinds, PLUS any
 * city or kind an organizer typed on a published, upcoming event that
 * isn't a preset yet (so "Ago-Iwoye" shows up once an event there exists).
 */
export async function alertFormOptions(): Promise<{ cities: AlertOption[]; categories: AlertOption[] }> {
  const cities = [...CITY_OPTIONS];
  const categories = [...CATEGORY_OPTIONS];

  try {
    const events = await prisma.event.findMany({
      where: { status: "PUBLISHED", startsAt: { gt: new Date() } },
      select: { details: true },
      take: 500,
    });
    for (const e of events) {
      const d = parseEventDetails(e.details);
      addOption(cities, d.city);
      addOption(categories, d.category);
    }
  } catch (err) {
    // The presets are enough to show the form; never fail the page over this.
    console.error("[domnine] couldn't load alert options from events", err);
  }

  return { cities, categories };
}

function addOption(list: AlertOption[], label: string) {
  const key = toKey(label);
  if (key && !list.some((o) => o.key === key)) list.push({ key, label: label.trim() });
}

/** The subscription behind a link's token, or null. Tokens are long and random. */
export async function subscriberByToken(token: string | undefined | null) {
  if (!token || token.length < 20 || token.length > 100) return null;
  if (!(await alertTablesReady())) return null;
  return prisma.alertSubscriber.findUnique({ where: { token } });
}

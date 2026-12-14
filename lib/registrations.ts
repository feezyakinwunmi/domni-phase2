import { prisma } from "@/lib/prisma";
import { parseEventDetails } from "@/lib/event-details";

/* ==========================================================================
 * ONE REGISTRATION PER EMAIL
 *
 * Helpers around the event_registrations table: one row per (event, email),
 * with a UNIQUE index so the same email can't register twice for an event.
 *
 *   - lib/actions/tickets.ts  claims the row when tickets are issued (the
 *                             real guard) and checks it early for a
 *                             friendly message.
 *   - lib/actions/events.ts   frees emails whose tickets the organizer
 *                             deleted, so those people can register again.
 *
 * Server-only: imported by server actions, never by client components.
 * ========================================================================== */

/* --------------------------------------------------------------------------
 * Is the table there yet?
 *
 * The table is created by running
 * prisma/migrations/20261214220000_event_registrations/migration.sql in
 * Supabase. Until that has been run, we skip the guard instead of failing
 * every registration with "table does not exist", so the site keeps working
 * exactly as before.
 *
 * Once the table is found we remember it for the life of this server
 * instance. We do NOT cache "missing", so the guard switches itself on as
 * soon as the SQL has been run, with no redeploy needed.
 * ------------------------------------------------------------------------ */
let tableFound = false;

export async function registrationTableReady(): Promise<boolean> {
  if (tableFound) return true;

  const rows = await prisma.$queryRaw<{ found: boolean }[]>`
    SELECT to_regclass('public.event_registrations') IS NOT NULL AS found`;

  tableFound = Boolean(rows[0]?.found);
  if (!tableFound) {
    console.warn("[domnine] event_registrations table missing: one-registration-per-email is not enforced yet");
  }
  return tableFound;
}

/**
 * True when this event wants the rule (the organizer's
 * "One registration per email" switch, on by default) AND the table
 * exists to enforce it.
 */
export async function shouldEnforceOneRegistration(eventDetails: unknown): Promise<boolean> {
  if (!parseEventDetails(eventDetails).oneRegistrationPerEmail) return false;
  return registrationTableReady();
}

/**
 * Has this email already registered for this event?
 *
 * Only the friendly early warning shown before checkout. The UNIQUE index,
 * hit inside issueTickets(), is what actually guarantees one registration.
 */
export async function isAlreadyRegistered(eventId: string, email: string): Promise<boolean> {
  const existing = await prisma.eventRegistration.findUnique({
    where: { eventId_email: { eventId, email: email.trim().toLowerCase() } },
    select: { id: true },
  });
  return existing !== null;
}

/**
 * Frees up emails that no longer hold any valid ticket for this event,
 * e.g. after the organizer removed a ticket type (and its tickets).
 * Without this, those people would be told "already registered" forever.
 *
 * Never throws: a failed cleanup must not undo the organizer's save.
 */
export async function releaseOrphanedRegistrations(eventId: string): Promise<void> {
  try {
    if (!(await registrationTableReady())) return;

    await prisma.$executeRaw`
      DELETE FROM "event_registrations" r
      WHERE r."eventId" = ${eventId}::uuid
        AND NOT EXISTS (
          SELECT 1
          FROM "tickets" t
          JOIN "ticket_types" tt ON tt."id" = t."ticketTypeId"
          JOIN "event_sections" s ON s."id" = tt."sectionId"
          WHERE s."eventId" = r."eventId"
            AND lower(trim(t."guestEmail")) = r."email"
            AND t."status" IN ('VALID', 'CHECKED_IN')
        )`;
  } catch (err) {
    console.error("[domnine] couldn't release registrations for removed tickets", err);
  }
}

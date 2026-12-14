-- =====================================================================
-- One registration per email, per event.
--
-- Run once in the Supabase SQL editor of the database DOMN9 uses
-- (safe to run again: every statement is IF NOT EXISTS / idempotent).
-- Additive only: no existing table or row is changed.
--
-- WHAT IT DOES
-- Creates "event_registrations", one row per (event, email). The UNIQUE
-- index on ("eventId", "email") is what actually stops the same email
-- registering twice for one event: Postgres refuses the second row even
-- when two requests arrive at the same moment.
--
-- Until this has been run, the app keeps working exactly as before
-- (lib/actions/tickets.ts checks the table exists and skips the guard
-- if it doesn't), so deploying the code first is safe.
-- =====================================================================

CREATE TABLE IF NOT EXISTS "event_registrations" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    -- Always lowercased + trimmed by the app before it is saved.
    "email" TEXT NOT NULL,
    "transactionId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "event_registrations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "event_registrations_eventId_fkey" FOREIGN KEY ("eventId")
        REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- THE GUARD: one row per event + email.
CREATE UNIQUE INDEX IF NOT EXISTS "event_registrations_eventId_email_key"
    ON "event_registrations"("eventId", "email");

-- Same lock-down as every other table (see prisma/lock-down-rls.sql):
-- the browser's public Supabase key gets no access; only the server
-- (Prisma, as the database owner) reads and writes this table.
ALTER TABLE "event_registrations" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "event_registrations" FROM anon, authenticated;

-- ---------------------------------------------------------------------
-- Backfill: record everyone who already holds a valid ticket, so people
-- who registered BEFORE this change can't register again either.
-- When an email already has several orders for one event, the earliest
-- one is kept as "the" registration; their existing tickets stay valid.
-- ---------------------------------------------------------------------
INSERT INTO "event_registrations" ("id", "eventId", "email", "transactionId", "createdAt")
SELECT DISTINCT ON (s."eventId", lower(trim(t."guestEmail")))
       gen_random_uuid(),
       s."eventId",
       lower(trim(t."guestEmail")),
       t."transactionId",
       t."createdAt"
FROM "tickets" t
JOIN "ticket_types" tt ON tt."id" = t."ticketTypeId"
JOIN "event_sections" s ON s."id" = tt."sectionId"
WHERE t."status" IN ('VALID', 'CHECKED_IN')
  AND t."guestEmail" IS NOT NULL
  AND trim(t."guestEmail") <> ''
ORDER BY s."eventId", lower(trim(t."guestEmail")), t."createdAt"
ON CONFLICT ("eventId", "email") DO NOTHING;

-- Check: how many registrations were recorded per event.
SELECT e."title", count(*) AS registrations
FROM "event_registrations" r
JOIN "events" e ON e."id" = r."eventId"
GROUP BY e."title"
ORDER BY registrations DESC;

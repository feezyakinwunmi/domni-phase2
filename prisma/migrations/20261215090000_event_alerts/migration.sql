-- =====================================================================
-- New-event alerts (email now, WhatsApp later).
--
-- Run once in the Supabase SQL editor of the database Domnine uses
-- (safe to run again: every statement is IF NOT EXISTS / idempotent).
-- Additive only: no existing table or row is changed.
--
-- WHAT IT CREATES
--   alert_subscribers  people who opted in on /alerts (double opt-in:
--                      they only get alerts after clicking the confirm
--                      link in their email).
--   event_alert_jobs   one row per announced event. UNIQUE("eventId"),
--                      so an event is announced at most once.
--   alert_deliveries   one row per (event, person, channel). The UNIQUE
--                      index is what stops anyone getting the same alert
--                      twice, even if two workers run at the same time.
--
-- Until this has been run, the app keeps working exactly as before:
-- lib/alerts/tables.ts checks the tables exist, the /alerts page says
-- alerts are coming soon, and publishing an event sends nothing.
-- =====================================================================

CREATE TABLE IF NOT EXISTS "alert_subscribers" (
    "id" UUID NOT NULL,
    -- Always lowercased + trimmed by the app before it is saved.
    "email" TEXT NOT NULL,
    -- International form, digits only, e.g. 2348012345678.
    "whatsappNumber" TEXT,
    "whatsappOptIn" BOOLEAN NOT NULL DEFAULT false,
    -- Empty array = "anywhere" / "every kind of event".
    "cities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    -- PENDING | ACTIVE | UNSUBSCRIBED
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    -- Secret for the confirm / manage / unsubscribe links.
    "token" TEXT NOT NULL,
    -- Proof of consent: the sentence they agreed to, and when.
    "consentText" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMP(3),
    "unsubscribedAt" TIMESTAMP(3),
    "lastLinkEmailAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "alert_subscribers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "alert_subscribers_email_key" ON "alert_subscribers"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "alert_subscribers_token_key" ON "alert_subscribers"("token");
CREATE INDEX IF NOT EXISTS "alert_subscribers_status_idx" ON "alert_subscribers"("status");

CREATE TABLE IF NOT EXISTS "event_alert_jobs" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    -- PENDING | SENDING | DONE | SKIPPED
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "cursor" UUID,
    "lockedUntil" TIMESTAMP(3),
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    CONSTRAINT "event_alert_jobs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "event_alert_jobs_eventId_fkey" FOREIGN KEY ("eventId")
        REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "event_alert_jobs_eventId_key" ON "event_alert_jobs"("eventId");
CREATE INDEX IF NOT EXISTS "event_alert_jobs_status_idx" ON "event_alert_jobs"("status");

CREATE TABLE IF NOT EXISTS "alert_deliveries" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "subscriberId" UUID NOT NULL,
    -- EMAIL | WHATSAPP
    "channel" TEXT NOT NULL,
    -- QUEUED | SENT | FAILED
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    CONSTRAINT "alert_deliveries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "alert_deliveries_eventId_fkey" FOREIGN KEY ("eventId")
        REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "alert_deliveries_subscriberId_fkey" FOREIGN KEY ("subscriberId")
        REFERENCES "alert_subscribers"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- THE GUARD: one alert per event, per person, per channel.
CREATE UNIQUE INDEX IF NOT EXISTS "alert_deliveries_eventId_subscriberId_channel_key"
    ON "alert_deliveries"("eventId", "subscriberId", "channel");
CREATE INDEX IF NOT EXISTS "alert_deliveries_subscriberId_idx" ON "alert_deliveries"("subscriberId");

-- Same lock-down as every other table (see prisma/lock-down-rls.sql):
-- the browser's public Supabase key gets no access at all (these tables
-- hold emails and phone numbers). Only the server (Prisma, as the
-- database owner) reads and writes them.
ALTER TABLE "alert_subscribers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_alert_jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "alert_deliveries" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "alert_subscribers" FROM anon, authenticated;
REVOKE ALL ON TABLE "event_alert_jobs" FROM anon, authenticated;
REVOKE ALL ON TABLE "alert_deliveries" FROM anon, authenticated;

-- Check: all three tables should be listed.
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('alert_subscribers', 'event_alert_jobs', 'alert_deliveries');

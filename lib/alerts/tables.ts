import { prisma } from "@/lib/prisma";

/* ==========================================================================
 * ARE THE ALERT TABLES THERE YET?
 *
 * The tables are created by running
 * prisma/migrations/20261215090000_event_alerts/migration.sql in Supabase.
 * Until then the whole feature stays switched off by itself: the sign-up
 * page says alerts are coming soon and publishing an event sends nothing,
 * instead of every publish failing with "table does not exist".
 *
 * Same pattern as lib/registrations.ts: once found we remember it for the
 * life of this server instance; "missing" is never cached, so the feature
 * switches itself on as soon as the SQL has been run, with no redeploy.
 *
 * Server-only.
 * ========================================================================== */

let tablesFound = false;

export async function alertTablesReady(): Promise<boolean> {
  if (tablesFound) return true;
  try {
    const rows = await prisma.$queryRaw<{ found: boolean }[]>`
      SELECT (
        to_regclass('public.alert_subscribers') IS NOT NULL AND
        to_regclass('public.event_alert_jobs')  IS NOT NULL AND
        to_regclass('public.alert_deliveries')  IS NOT NULL
      ) AS found`;
    tablesFound = Boolean(rows[0]?.found);
  } catch (err) {
    console.error("[domnine] couldn't check the alert tables", err);
    return false;
  }
  if (!tablesFound) console.warn("[domnine] alert tables missing: new-event alerts are switched off");
  return tablesFound;
}

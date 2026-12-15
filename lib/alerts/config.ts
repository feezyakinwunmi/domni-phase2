/* ==========================================================================
 * NEW-EVENT ALERTS: SETTINGS
 *
 * Everything is set in Vercel → Project "domni" → Settings → Environment
 * Variables. Only RESEND_API_KEY is needed for email alerts; it is the
 * same key the ticket emails already use.
 *
 *   RESEND_API_KEY            required for any email (already set)
 *   ALERTS_EMAIL_FROM         optional sender for alerts,
 *                             default "Domnine Events <events@domnine.com>"
 *                             (domnine.com is verified in Resend, so any
 *                             address @domnine.com works)
 *   ALERTS_PAUSED             "true" stops all alert sending at once
 *                             (sign-ups still work). Emergency switch.
 *   CRON_SECRET               protects /api/cron/event-alerts. Vercel Cron
 *                             sends it automatically once it's set.
 *
 *   WhatsApp (off until all of these are set; see lib/alerts/whatsapp.ts):
 *   WHATSAPP_ALERTS_ENABLED   "true" to switch WhatsApp alerts on
 *   WHATSAPP_TOKEN            permanent access token from Meta
 *   WHATSAPP_PHONE_NUMBER_ID  the business number's id from Meta
 *   WHATSAPP_TEMPLATE_NAME    approved template, default "new_event_alert"
 *   WHATSAPP_TEMPLATE_LANG    template language code, default "en"
 *
 * Safe to import anywhere on the server.
 * ========================================================================== */

export const DEFAULT_ALERTS_FROM = "Domnine Events <events@domnine.com>";

/** Public site address used in every link we send. */
export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://domnine.com").replace(/\/$/, "");
}

/** True when email alerts can be sent at all. */
export function emailAlertsConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

/** The emergency stop. */
export function alertsPaused() {
  return process.env.ALERTS_PAUSED === "true";
}

/** True only when WhatsApp is switched on AND fully configured. */
export function whatsappAlertsEnabled() {
  return (
    process.env.WHATSAPP_ALERTS_ENABLED === "true" &&
    Boolean(process.env.WHATSAPP_TOKEN) &&
    Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID)
  );
}

/* --------------------------------------------------------------------------
 * Limits. Kept here so they're easy to find and change.
 * ------------------------------------------------------------------------ */

/** People per batch. Resend's batch endpoint takes at most 100 emails. */
export const BATCH_SIZE = 100;

/**
 * Pause between batches. Resend allows 2 requests a second on its default
 * plan; one batch is one request, so 600 ms keeps us safely under it.
 */
export const BATCH_PAUSE_MS = 600;

/**
 * How long one run may keep sending before it stops and leaves the rest
 * for the next run. Well inside Vercel's function time limit.
 */
export const RUN_BUDGET_MS = 45_000;

/** How long a job stays locked to the run working on it. */
export const JOB_LOCK_MS = 2 * 60_000;

/**
 * Most events one organizer can announce in 24 hours. Stops a new or
 * hijacked organizer account from flooding everyone's inbox.
 */
export const MAX_ANNOUNCEMENTS_PER_ORGANIZER_PER_DAY = 3;

/** Minimum gap between confirm/manage emails to the same address. */
export const LINK_EMAIL_COOLDOWN_MS = 10 * 60_000;

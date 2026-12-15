import { Resend } from "resend";
import { DEFAULT_ALERTS_FROM, emailAlertsConfigured, siteUrl } from "@/lib/alerts/config";

/* ==========================================================================
 * NEW-EVENT ALERTS: THE EMAILS
 *
 * Three emails, all sent through Resend (same RESEND_API_KEY as tickets):
 *
 *   1. CONFIRM   "Confirm your Domnine event alerts". Sent after someone
 *                signs up. Nothing else is ever sent to an address until
 *                its owner clicks this link (double opt-in), so nobody can
 *                sign someone else up.
 *   2. MANAGE    "Manage your Domnine event alerts". Sent when an address
 *                that is already signed up (or unsubscribed) uses the form
 *                again. The public form never changes an existing
 *                subscription by itself; the owner does it from this link.
 *   3. ALERT     "New event in Lagos: Founders' Night". The alert itself,
 *                built here and sent in batches by lib/alerts/sender.ts.
 *                Every alert carries an unsubscribe link in the body AND
 *                the List-Unsubscribe headers that give Gmail / Yahoo /
 *                Apple Mail their one-click "Unsubscribe" button.
 *
 * Server-only.
 * ========================================================================== */

/** The sender address for every alert email. */
export function alertsFrom() {
  return process.env.ALERTS_EMAIL_FROM || DEFAULT_ALERTS_FROM;
}

/** Makes organizer-typed text safe to place inside the HTML email. */
export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* --------------------------------------------------------------------------
 * Links. Every link carries the subscriber's secret token, so the pages
 * know whose alerts to change without anyone having to log in.
 * ------------------------------------------------------------------------ */

export const confirmLink = (token: string) => `${siteUrl()}/alerts/confirm?token=${encodeURIComponent(token)}`;
export const manageLink = (token: string) => `${siteUrl()}/alerts/manage?token=${encodeURIComponent(token)}`;
/** The page people land on from the "Unsubscribe" link in the email body. */
export const unsubscribePageLink = (token: string) => `${siteUrl()}/alerts/unsubscribe?token=${encodeURIComponent(token)}`;
/** The address mail apps POST to for one-click unsubscribe (RFC 8058). */
export const unsubscribeApiLink = (token: string) => `${siteUrl()}/api/alerts/unsubscribe?token=${encodeURIComponent(token)}`;

/** Headers that give mail apps their own one-click "Unsubscribe" button. */
export function unsubscribeHeaders(token: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${unsubscribeApiLink(token)}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

/* --------------------------------------------------------------------------
 * Shared layout: simple, table-free HTML that renders well in Gmail and on
 * phones. Same look as the ticket emails (lib/ticket-email.ts).
 * ------------------------------------------------------------------------ */

function layout(inner: string, footer = "") {
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1e1b3a">
    ${inner}
    <p style="font-size:13px;color:#8a879c;margin-top:32px">Domnine · domnine.com</p>
    ${footer}
  </div>`;
}

function button(href: string, label: string) {
  return `
    <p style="margin:28px 0">
      <a href="${escapeHtml(href)}"
         style="background:#7c3aed;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:15px;font-weight:bold">
        ${escapeHtml(label)}
      </a>
    </p>`;
}

/** Sends one email. Never throws; returns false on any problem. */
async function sendOne(to: string, subject: string, html: string, text: string, headers?: Record<string, string>) {
  if (!emailAlertsConfigured()) return false;
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({ from: alertsFrom(), to, subject, html, text, headers });
    if (error) {
      console.error("[domnine] alert email failed", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[domnine] alert email failed", err);
    return false;
  }
}

/* --------------------------------------------------------------------------
 * 1. CONFIRM
 * ------------------------------------------------------------------------ */

export function sendConfirmEmail(to: string, token: string, followingLine: string) {
  const link = confirmLink(token);
  const subject = "Confirm your Domnine event alerts";
  const text = [
    "Hi,",
    "",
    "Someone (hopefully you) asked Domnine to email this address when new events are published.",
    followingLine,
    "",
    "Confirm here to start getting alerts:",
    link,
    "",
    "If this wasn't you, ignore this email. You won't hear from us again.",
    "",
    "Domnine",
  ].join("\n");
  const html = layout(`
    <p style="font-size:15px">Hi,</p>
    <p style="font-size:15px">Someone (hopefully you) asked Domnine to email this address when new events are published.</p>
    <p style="font-size:14px;color:#55526b">${escapeHtml(followingLine)}</p>
    ${button(link, "Yes, send me alerts")}
    <p style="font-size:13px;color:#55526b">If this wasn't you, ignore this email. You won't hear from us again.</p>`);
  return sendOne(to, subject, html, text);
}

/* --------------------------------------------------------------------------
 * 2. MANAGE
 * ------------------------------------------------------------------------ */

export function sendManageEmail(to: string, token: string) {
  const link = manageLink(token);
  const subject = "Manage your Domnine event alerts";
  const text = [
    "Hi,",
    "",
    "This address already has Domnine event alerts set up (or switched off).",
    "Use this link to change the cities and kinds of event you follow, or to switch alerts on or off:",
    link,
    "",
    "If this wasn't you, ignore this email. Nothing has changed.",
    "",
    "Domnine",
  ].join("\n");
  const html = layout(`
    <p style="font-size:15px">Hi,</p>
    <p style="font-size:15px">This address already has Domnine event alerts set up (or switched off).</p>
    <p style="font-size:14px;color:#55526b">Use the button to change the cities and kinds of event you follow, or to switch alerts on or off.</p>
    ${button(link, "Manage my alerts")}
    <p style="font-size:13px;color:#55526b">If this wasn't you, ignore this email. Nothing has changed.</p>`);
  return sendOne(to, subject, html, text);
}

/* --------------------------------------------------------------------------
 * 3. ALERT
 * ------------------------------------------------------------------------ */

export type AlertEventInfo = {
  title: string;
  slug: string;
  when: string; // e.g. "Sat 20 Dec 2026 · 6:00 PM"
  venue: string;
  priceLine: string; // e.g. "Free" or "From ₦5,000"
  coverImage: string | null;
  cityLabel: string; // e.g. "Lagos", or "" when unknown
  categoryLabel: string; // e.g. "Music & concerts", or ""
};

/** Everything Resend needs for one alert email. */
export function buildAlertEmail(to: string, token: string, e: AlertEventInfo, followingLine: string) {
  const eventLink = `${siteUrl()}/events/${encodeURIComponent(e.slug)}`;
  const subject = e.cityLabel ? `New event in ${e.cityLabel}: ${e.title}` : `New event on Domnine: ${e.title}`;
  const meta = [e.categoryLabel, e.priceLine].filter(Boolean).join(" · ");

  const text = [
    `New on Domnine: ${e.title}`,
    `${e.when} · ${e.venue}`,
    meta,
    "",
    "See the event and get tickets:",
    eventLink,
    "",
    "--",
    followingLine,
    `Change what you follow: ${manageLink(token)}`,
    `Unsubscribe: ${unsubscribePageLink(token)}`,
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");

  // Only show the cover when it is a normal https image address.
  const cover =
    e.coverImage && /^https:\/\//i.test(e.coverImage)
      ? `<img src="${escapeHtml(e.coverImage)}" alt="" width="472" style="width:100%;max-width:472px;border-radius:14px;display:block;margin-bottom:18px" />`
      : "";

  const html = layout(
    `
    ${cover}
    <p style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#7c3aed;font-weight:bold;margin:0 0 6px">New event</p>
    <h1 style="font-size:22px;line-height:1.3;margin:0 0 10px">${escapeHtml(e.title)}</h1>
    <p style="font-size:14px;color:#55526b;margin:0">${escapeHtml(e.when)} · ${escapeHtml(e.venue)}</p>
    ${meta ? `<p style="font-size:14px;color:#55526b;margin:6px 0 0">${escapeHtml(meta)}</p>` : ""}
    ${button(eventLink, "See event & get tickets")}`,
    `
    <p style="font-size:12px;color:#8a879c;line-height:1.6">
      ${escapeHtml(followingLine)}<br />
      <a href="${escapeHtml(manageLink(token))}" style="color:#8a879c">Change what you follow</a>
      &nbsp;·&nbsp;
      <a href="${escapeHtml(unsubscribePageLink(token))}" style="color:#8a879c">Unsubscribe</a>
    </p>`
  );

  return { from: alertsFrom(), to, subject, html, text, headers: unsubscribeHeaders(token) };
}

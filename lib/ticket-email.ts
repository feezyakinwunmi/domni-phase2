import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { formatDate, formatTime } from "@/lib/format";

/* ==========================================================================
 * TICKET EMAILS
 *
 * Sends attendees a link to their ticket page, which shows the full ticket
 * with its QR code. Used in two places:
 *
 *   1. Automatically, right after a registration or payment issues tickets
 *      (lib/actions/tickets.ts).
 *   2. By the organizer, from the "Resend email" button in the Attendees
 *      list (lib/actions/ticket-email.ts).
 *
 * SET-UP (Vercel → Project "domni" → Settings → Environment Variables):
 *   RESEND_API_KEY  the API key from resend.com (required)
 *   EMAIL_FROM      sender, e.g. "Domnine <tickets@domnine.com>". The domain
 *                   must be verified in Resend. Optional: defaults below.
 *
 * Without RESEND_API_KEY nothing is sent and nothing breaks: registrations
 * work exactly as before, and the resend button explains that email isn't
 * set up yet.
 * ========================================================================== */

const DEFAULT_FROM = "Domnine <tickets@domnine.com>";

export type TicketEmailResult =
  | { sent: true }
  | { sent: false; reason: "not_configured" | "no_email" | "not_found" | "failed"; message: string };

/** Public site address, used to build the ticket link in the email. */
function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://domnine.com").replace(/\/$/, "");
}

/** True once RESEND_API_KEY is set on the server. */
export function ticketEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

/** Makes text safe to place inside the HTML email. */
function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type EmailContent = {
  to: string;
  name: string;
  eventTitle: string;
  when: string;
  venue: string;
  ticketLink: string;
  ticketNumbers: string[];
};

/** Builds the subject, HTML and plain-text bodies of the ticket email. */
function buildEmail(c: EmailContent) {
  const count = c.ticketNumbers.length;
  const subject = `Your ticket${count > 1 ? "s" : ""} for ${c.eventTitle}`;
  const numbersText = c.ticketNumbers.length ? `Ticket number${count > 1 ? "s" : ""}: ${c.ticketNumbers.join(", ")}` : "";

  // Plain-text version, for mail apps that don't show HTML.
  const text = [
    `Hi ${c.name || "there"},`,
    "",
    `Here ${count > 1 ? "are your tickets" : "is your ticket"} for ${c.eventTitle}.`,
    `${c.when} · ${c.venue}`,
    numbersText,
    "",
    `Open your ticket (show the QR code at the entrance):`,
    c.ticketLink,
    "",
    "Keep this email: the link always brings your ticket back.",
    "",
    "Domnine",
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");

  // Simple, table-free HTML that renders well in Gmail and on phones.
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1e1b3a">
    <p style="font-size:15px">Hi ${escapeHtml(c.name || "there")},</p>
    <p style="font-size:15px">Here ${count > 1 ? "are your tickets" : "is your ticket"} for <strong>${escapeHtml(c.eventTitle)}</strong>.</p>
    <p style="font-size:14px;color:#55526b">${escapeHtml(c.when)} · ${escapeHtml(c.venue)}</p>
    ${numbersText ? `<p style="font-size:14px;color:#55526b">${escapeHtml(numbersText)}</p>` : ""}
    <p style="margin:28px 0">
      <a href="${escapeHtml(c.ticketLink)}"
         style="background:#7c3aed;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:15px;font-weight:bold">
        Open my ticket
      </a>
    </p>
    <p style="font-size:13px;color:#55526b">Show the QR code on your ticket at the entrance. Keep this email: the link always brings your ticket back.</p>
    <p style="font-size:13px;color:#8a879c">Domnine</p>
  </div>`;

  return { subject, html, text };
}

/** Sends one email through Resend. Never throws. */
async function send(content: EmailContent): Promise<TicketEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: "not_configured", message: "Ticket emails aren't set up yet (RESEND_API_KEY is missing)." };
  }

  try {
    const { subject, html, text } = buildEmail(content);
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || DEFAULT_FROM,
      to: content.to,
      subject,
      html,
      text,
    });
    if (error) {
      console.error("[domnine] ticket email failed", error);
      return { sent: false, reason: "failed", message: "The email couldn't be sent. Please try again in a moment." };
    }
    return { sent: true };
  } catch (err) {
    console.error("[domnine] ticket email failed", err);
    return { sent: false, reason: "failed", message: "The email couldn't be sent. Please try again in a moment." };
  }
}

/** Loads the event details an email needs from one ticket's id. */
const ticketForEmail = (where: { id: string } | { transactionId: string }) =>
  prisma.ticket.findMany({
    where,
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      guestEmail: true,
      guestName: true,
      holderName: true,
      ticketNumber: true,
      ticketType: { select: { section: { select: { event: { select: { title: true, startsAt: true, venue: true } } } } } },
    },
  });

/**
 * Emails a whole order (every ticket bought together) a link to its
 * tickets. Called right after tickets are issued. Never throws, so a mail
 * problem can't undo or block a registration.
 */
export async function sendOrderTicketEmail(transactionId: string, reference: string): Promise<TicketEmailResult> {
  if (!ticketEmailConfigured()) {
    return { sent: false, reason: "not_configured", message: "Ticket emails aren't set up yet." };
  }
  try {
    const tickets = await ticketForEmail({ transactionId });
    const first = tickets[0];
    if (!first) return { sent: false, reason: "not_found", message: "No tickets found for this order." };
    if (!first.guestEmail) return { sent: false, reason: "no_email", message: "This order has no email address." };

    const event = first.ticketType.section.event;
    return await send({
      to: first.guestEmail,
      name: first.holderName || first.guestName || "",
      eventTitle: event.title,
      when: `${formatDate(event.startsAt)} · ${formatTime(event.startsAt)}`,
      venue: event.venue || "Venue TBA",
      // The order page shows every ticket in the order.
      ticketLink: `${siteUrl()}/tickets/success?order=${encodeURIComponent(reference)}`,
      ticketNumbers: tickets.map((t) => t.ticketNumber).filter((n): n is string => Boolean(n)),
    });
  } catch (err) {
    console.error("[domnine] order ticket email failed", err);
    return { sent: false, reason: "failed", message: "The email couldn't be sent." };
  }
}

/** Emails ONE ticket's link to its holder (the organizer's resend button). */
export async function sendSingleTicketEmail(ticketId: string): Promise<TicketEmailResult> {
  const [ticket] = await ticketForEmail({ id: ticketId });
  if (!ticket) return { sent: false, reason: "not_found", message: "Ticket not found." };
  if (!ticket.guestEmail) return { sent: false, reason: "no_email", message: "This attendee has no email address." };

  const event = ticket.ticketType.section.event;
  return send({
    to: ticket.guestEmail,
    name: ticket.holderName || ticket.guestName || "",
    eventTitle: event.title,
    when: `${formatDate(event.startsAt)} · ${formatTime(event.startsAt)}`,
    venue: event.venue || "Venue TBA",
    ticketLink: `${siteUrl()}/tickets/success?id=${encodeURIComponent(ticket.id)}`,
    ticketNumbers: ticket.ticketNumber ? [ticket.ticketNumber] : [],
  });
}

"use server";

import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isUuid } from "@/lib/errors";
import { sendOrderTicketEmail, ticketEmailConfigured } from "@/lib/ticket-email";

/* ==========================================================================
 * "LOST YOUR TICKET?" — attendee self-service on the event page
 *
 * SECURITY: anyone can type anyone's email, so an email ALONE never shows a
 * ticket on screen (that would let a stranger take someone else's QR code).
 *
 *   - Email + the phone number they registered with  -> tickets shown on
 *     screen right away (works today, needs the event to have a Phone field).
 *   - Email alone -> the ticket link is EMAILED to that address, so only
 *     the inbox owner gets it (works once RESEND_API_KEY is set).
 *
 * The answer never says whether an email is registered, so the form can't
 * be used to check who is attending. Attempts are rate limited.
 * ========================================================================== */

export type FindTicketResult =
  | { status: "found"; tickets: { id: string; title: string; ticketNumber: string | null }[] }
  | { status: "sent"; message: string }
  | { status: "error"; message: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* --------------------------------------------------------------------------
 * Rate limiting: at most 5 tries per 10 minutes, per visitor and per email.
 *
 * Kept in memory, so it is per server instance (Vercel may run a few at
 * once). It is enough to stop someone guessing phone numbers by hand.
 * ------------------------------------------------------------------------ */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_TRIES = 5;
const attempts = new Map<string, number[]>();

function tooManyTries(key: string) {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  attempts.set(key, recent);
  // Keep the map from growing forever on a busy day.
  if (attempts.size > 5000) attempts.clear();
  return recent.length > MAX_TRIES;
}

/**
 * Compares phone numbers by their last 10 digits, so "+234 803 123 4567",
 * "08031234567" and "803-123-4567" all match.
 */
function samePhone(a: string, b: string) {
  const digits = (v: string) => v.replace(/\D/g, "").slice(-10);
  const x = digits(a);
  return x.length >= 7 && x === digits(b);
}

export async function findMyTicket(input: { eventId: string; email: string; phone?: string }): Promise<FindTicketResult> {
  try {
    const email = String(input?.email ?? "").trim().toLowerCase();
    const phone = String(input?.phone ?? "").trim();

    if (!isUuid(input?.eventId)) return { status: "error", message: "This event isn't available." };
    if (!EMAIL_RE.test(email)) return { status: "error", message: "Enter the email you registered with." };

    // --- rate limit (per visitor IP, and per email for this event)
    const h = await headers();
    const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    if (tooManyTries(`ip:${ip}`) || tooManyTries(`email:${input.eventId}:${email}`)) {
      return { status: "error", message: "Too many tries. Please wait a few minutes and try again." };
    }

    // --- the event's Phone question, if it has one
    const phoneField = await prisma.registrationField.findFirst({
      where: { eventId: input.eventId, type: "phone" },
      orderBy: { sortOrder: "asc" },
      select: { id: true },
    });

    // --- every valid ticket this email holds for this event
    const tickets = await prisma.ticket.findMany({
      where: {
        guestEmail: { equals: email, mode: "insensitive" },
        status: { in: ["VALID", "CHECKED_IN"] },
        ticketType: { section: { eventId: input.eventId } },
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        ticketNumber: true,
        transactionId: true,
        ticketType: { select: { title: true } },
        transaction: { select: { reference: true } },
        registration_answers: phoneField ? { where: { fieldId: phoneField.id }, select: { value: true } } : false,
      },
    });

    // --- 1. Email + matching phone: show the tickets on screen.
    if (phoneField && phone) {
      const matched = tickets.filter((t) =>
        (t.registration_answers ?? []).some((a) => a.value && samePhone(phone, a.value))
      );
      if (matched.length) {
        return {
          status: "found",
          tickets: matched.map((t) => ({ id: t.id, title: t.ticketType.title, ticketNumber: t.ticketNumber })),
        };
      }
    }

    // --- 2. Otherwise email the ticket link(s), one email per order.
    const emailReady = ticketEmailConfigured();
    if (emailReady && tickets.length) {
      const orders = new Map<string, string>();
      for (const t of tickets) {
        if (t.transactionId && t.transaction?.reference) orders.set(t.transactionId, t.transaction.reference);
      }
      await Promise.all([...orders].map(([txId, reference]) => sendOrderTicketEmail(txId, reference)));
    }

    // Same answer whether or not the email is registered.
    if (emailReady) {
      return {
        status: "sent",
        message: "If this email is registered for this event, we've sent the ticket link to it. Check your inbox and spam folder.",
      };
    }
    return {
      status: "error",
      message: phoneField
        ? "We couldn't match those details. Use the same email and phone number you registered with, or ask the organizer at the entrance."
        : "Ask the organizer at the entrance: they can look up your ticket by your name.",
    };
  } catch (err) {
    console.error("[domnine] find ticket failed", err);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}

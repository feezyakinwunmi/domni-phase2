"use server";

import { prisma } from "@/lib/prisma";
import { isUuid } from "@/lib/errors";
import { requireEventOwner } from "@/lib/auth";
import { sendSingleTicketEmail } from "@/lib/ticket-email";

export type ResendTicketResult = { ok: true; email: string } | { ok: false; error: string };

/**
 * "Resend email" button in the organizer's Attendees list.
 *
 * Emails one attendee a link to their own ticket page. Only the event's
 * organizer can trigger it, and it always goes to the email the attendee
 * registered with, never to an address typed in here.
 */
export async function resendTicketEmail(ticketId: string): Promise<ResendTicketResult> {
  if (!isUuid(ticketId)) return { ok: false, error: "Ticket not found." };

  // Find which event the ticket belongs to, then check the caller owns it.
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: { guestEmail: true, ticketType: { select: { section: { select: { eventId: true } } } } },
  });
  if (!ticket) return { ok: false, error: "Ticket not found." };

  const auth = await requireEventOwner(ticket.ticketType.section.eventId);
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await sendSingleTicketEmail(ticketId);
  if (!result.sent) return { ok: false, error: result.message };
  return { ok: true, email: ticket.guestEmail ?? "" };
}

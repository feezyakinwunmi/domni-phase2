import { prisma } from "@/lib/prisma";
import type { AttendeeFieldMeta, AttendeeRow } from "@/lib/attendees";
import { isRetiredField } from "@/lib/event-details";

/** Most rows the dashboard loads at once; exports always include everyone. */
export const DASHBOARD_ATTENDEE_LIMIT = 5000;

export async function loadAttendees(eventId: string, opts: { limit?: number } = {}) {
  const [fields, tickets] = await Promise.all([
    prisma.registrationField.findMany({
      where: { eventId },
      orderBy: { sortOrder: "asc" },
      select: { id: true, label: true, type: true, options: true, fieldType: true },
    }),
    prisma.ticket.findMany({
      where: { ticketType: { section: { eventId } } },
      orderBy: { createdAt: "desc" },
      take: opts.limit,
      include: { ticketType: { select: { id: true, title: true, priceKobo: true } }, registration_answers: true },
    }),
  ]);

  const rows: AttendeeRow[] = tickets.map((t) => ({
    id: t.id,
    ticketNumber: t.ticketNumber,
    name: t.holderName || t.guestName || "",
    email: t.guestEmail || "",
    ticketTypeId: t.ticketType.id,
    ticketTitle: t.ticketType.title,
    priceKobo: t.ticketType.priceKobo,
    status: t.status,
    createdAt: t.createdAt.toISOString(),
    checkedInAt: t.checkedInAt?.toISOString() ?? null,
    photoUrl: t.photoUrl,
    answers: Object.fromEntries(t.registration_answers.filter((a) => a.value).map((a) => [a.fieldId, a.value as string])),
  }));

  // Retired questions (removed from the form after people answered them)
  // still get a column, so those answers stay visible and in exports.
  const meta: AttendeeFieldMeta[] = fields.map((f) => ({
    id: f.id,
    label: isRetiredField(f) ? `${f.label} (removed question)` : f.label,
    type: f.type,
  }));
  return { rows, fields: meta };
}

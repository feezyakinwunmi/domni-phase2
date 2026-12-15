import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireEventOwner } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";

/* ==========================================================================
 * GET /api/tickets/checkin/search?eventId=...&q=...
 *
 * WHY THIS EXISTS
 * Some attendees arrive with nothing to scan: they never downloaded their
 * ticket, or the ticket email never reached them (for example when the
 * daily email limit was hit). At the door they say their name or email,
 * and the person scanning searches for it here.
 *
 * WHAT IT DOES
 * - Only the event's organizer may search (same rule as the check-in route).
 * - Searches ONLY this event's tickets.
 * - Matches part of the name, part of the email, or part of the ticket
 *   number, ignoring upper/lower case ("femi" finds "Akinwunmi Femi").
 * - Returns enough detail per ticket (email, ticket type, ticket number,
 *   checked-in state) for staff to pick the right person when two
 *   attendees share a name.
 *
 * WHAT IT DOES NOT DO
 * It never checks anyone in. Marking present goes through the existing
 * POST /api/tickets/checkin route (with `ticketId`), so there is still
 * exactly one place where a ticket can be admitted.
 * ========================================================================== */

/** Shortest search we accept, so one letter doesn't list the whole crowd. */
const MIN_QUERY_LENGTH = 2;

/** Most matches returned at once. Staff narrow the search if they need more. */
const MAX_RESULTS = 15;

export type CheckinSearchMatch = {
  ticketId: string;
  name: string;
  email: string;
  ticketType: string;
  ticketNumber: string | null;
  status: "VALID" | "CHECKED_IN" | "REFUNDED" | "VOID";
  checkedInAt: string | null;
  photoUrl: string | null;
};

export type CheckinSearchResponse =
  | { ok: true; matches: CheckinSearchMatch[]; moreThanShown: boolean }
  | { ok: false; message: string };

function reply(body: CheckinSearchResponse, status = 200) {
  return NextResponse.json(body, { status });
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const eventId = url.searchParams.get("eventId") ?? "";
    const q = (url.searchParams.get("q") ?? "").trim();

    // 1. Same access rule as scanning: only the event's organizer.
    const auth = await requireEventOwner(eventId);
    if (!auth.ok) return reply({ ok: false, message: auth.error }, 403);

    // 2. Too short to be useful: answer with nothing rather than everyone.
    if (q.length < MIN_QUERY_LENGTH) return reply({ ok: true, matches: [], moreThanShown: false });

    const contains = { contains: q, mode: "insensitive" as const };

    // 3. Look in this event's tickets only.
    //    We ask for one more than we show, to know if the list was cut.
    const tickets = await prisma.ticket.findMany({
      where: {
        ticketType: { section: { eventId } },
        OR: [
          { holderName: contains },
          { guestName: contains },
          { guestEmail: contains },
          { ticketNumber: contains },
        ],
      },
      // People still waiting to get in come first, then by name.
      // (Postgres sorts an enum in the order it was declared:
      //  VALID, CHECKED_IN, REFUNDED, VOID.)
      orderBy: [{ status: "asc" }, { holderName: "asc" }, { createdAt: "asc" }],
      take: MAX_RESULTS + 1,
      select: {
        id: true,
        holderName: true,
        guestName: true,
        guestEmail: true,
        ticketNumber: true,
        status: true,
        checkedInAt: true,
        photoUrl: true,
        ticketType: { select: { title: true } },
      },
    });

    const matches: CheckinSearchMatch[] = tickets.slice(0, MAX_RESULTS).map((t) => ({
      ticketId: t.id,
      name: t.holderName || t.guestName || "Guest",
      email: t.guestEmail || "",
      ticketType: t.ticketType.title,
      ticketNumber: t.ticketNumber,
      status: t.status,
      checkedInAt: t.checkedInAt ? formatDateTime(t.checkedInAt) : null,
      photoUrl: t.photoUrl,
    }));

    return reply({ ok: true, matches, moreThanShown: tickets.length > MAX_RESULTS });
  } catch (err) {
    return reply({ ok: false, message: toUserMessage(err, "Search failed. Try again.") }, 500);
  }
}

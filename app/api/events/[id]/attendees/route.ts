import { prisma } from "@/lib/prisma";
import { requireEventOwner } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { parseEventDetails } from "@/lib/event-details";
import { matchesAttendee, paramsToFilters, STATUS_LABELS } from "@/lib/attendees";
import { loadAttendees } from "@/lib/attendees-server";
import { buildXlsx } from "@/lib/xlsx";

function csvCell(value: unknown) {
  const s = value == null ? "" : String(value);
  // Prefix formula-looking values so Excel doesn't execute them.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Everyone registered for an event, with their form answers.
 * ?format=xlsx (default) or csv; the dashboard's search and filters apply too.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const auth = await requireEventOwner(id);
    if (!auth.ok) return new Response(auth.error, { status: 403 });

    const url = new URL(req.url);
    const format = url.searchParams.get("format") === "csv" ? "csv" : "xlsx";
    const filters = paramsToFilters(url.searchParams);

    const event = await prisma.event.findUniqueOrThrow({ where: { id }, select: { slug: true, title: true, details: true } });
    const details = parseEventDetails(event.details);
    const { rows, fields } = await loadAttendees(id);
    const matching = rows.filter((r) => matchesAttendee(r, filters, fields)).reverse(); // oldest first

    const header = [
      "Ticket number",
      details.nameLabel,
      details.emailLabel,
      "Ticket type",
      "Price (₦)",
      "Status",
      "Registered at",
      "Checked in at",
      ...fields.map((f) => f.label),
    ];
    const data = matching.map((r) => [
      r.ticketNumber ?? r.id.slice(0, 8),
      r.name,
      r.email,
      r.ticketTitle,
      r.priceKobo / 100,
      STATUS_LABELS[r.status] ?? r.status,
      formatDateTime(new Date(r.createdAt)),
      r.checkedInAt ? formatDateTime(new Date(r.checkedInAt)) : "",
      ...fields.map((f) => r.answers[f.id] ?? ""),
    ]);

    const filtered = matching.length !== rows.length;
    const base = `${event.slug}-attendees${filtered ? "-filtered" : ""}`;

    if (format === "csv") {
      const csv = "﻿" + [header, ...data].map((r) => r.map(csvCell).join(",")).join("\r\n");
      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${base}.csv"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    const file = buildXlsx("Attendees", header, data);
    return new Response(file, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${base}.xlsx"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return new Response(toUserMessage(err, "Export failed."), { status: 500 });
  }
}

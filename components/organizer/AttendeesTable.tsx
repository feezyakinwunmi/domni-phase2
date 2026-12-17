"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, Copy, Download, ExternalLink, FileSpreadsheet, Loader2, Mail, Search, X } from "lucide-react";
import { resendTicketEmail } from "@/lib/actions/ticket-email";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { LINK_SEP } from "@/lib/event-details";
import {
  FILTERABLE_TYPES,
  GROUP_PREFIX,
  STATUS_LABELS,
  filtersToParams,
  matchesAttendee,
  type AttendeeFieldMeta,
  type AttendeeFilters,
  type AttendeeRow,
} from "@/lib/attendees";

const PAGE = 100;

const STATUS_STYLES: Record<string, string> = {
  VALID: "bg-slate-100 text-slate-600",
  CHECKED_IN: "bg-emerald-100 text-emerald-700",
  REFUNDED: "bg-amber-100 text-amber-700",
  VOID: "bg-red-100 text-red-700",
};

// Filter dropdowns fill the row on phones (one per line, easy to tap) and size to their text from sm up.
const selectClass =
  "h-10 w-full min-w-0 rounded-[10px] border border-slate-200 bg-white px-3 text-sm text-ink-800 transition-colors hover:border-slate-300 focus:border-violet-400 sm:w-auto";

/* ------------------------------------------------------------------------
 * View / copy an attendee's ticket
 *
 * Every ticket already has its own page: /tickets/success?id=<ticket id>.
 * It shows the full ticket with its QR code, and the attendee can save or
 * download it from there. These two buttons let the organizer open that
 * page, or copy its link to send by WhatsApp, SMS or email, e.g. when
 * someone closed the ticket page without saving it.
 * ---------------------------------------------------------------------- */
function ticketPath(ticketId: string) {
  return `/tickets/success?id=${encodeURIComponent(ticketId)}`;
}

function TicketLinkActions({ ticketId, hasEmail }: { ticketId: string; hasEmail: boolean }) {
  const [copied, setCopied] = useState(false);
  const [sending, startSending] = useTransition();
  const [mailNote, setMailNote] = useState<{ ok: boolean; text: string } | null>(null);

  // Emails the attendee a link to their ticket (the address they registered with).
  function resendEmail() {
    setMailNote(null);
    startSending(async () => {
      const res = await resendTicketEmail(ticketId);
      setMailNote(res.ok ? { ok: true, text: "Sent" } : { ok: false, text: res.error });
      if (res.ok) setTimeout(() => setMailNote(null), 3000);
    });
  }

  async function copyLink() {
    // Full address (https://domnine.com/...), so it works when pasted anywhere.
    const url = `${window.location.origin}${ticketPath(ticketId)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard blocked (old browser / no permission): let them copy by hand.
      window.prompt("Copy this ticket link:", url);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    // flex-wrap: in the phone card layout the three buttons can drop onto a second line if needed.
    <span className="inline-flex flex-wrap items-center gap-1">
      <a
        href={ticketPath(ticketId)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-50"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        View ticket
      </a>
      <button
        type="button"
        onClick={copyLink}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Copied" : "Copy link"}
      </button>
      {hasEmail && (
        <button
          type="button"
          onClick={resendEmail}
          disabled={sending}
          title={mailNote && !mailNote.ok ? mailNote.text : "Email this attendee a link to their ticket"}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-60"
        >
          {sending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : mailNote?.ok ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Mail className="h-3.5 w-3.5" />
          )}
          {sending ? "Sending" : mailNote?.ok ? "Sent" : "Resend email"}
        </button>
      )}
      {/* Failure reason (e.g. email not set up yet) shown beside the buttons. */}
      {mailNote && !mailNote.ok && <span className="max-w-[220px] whitespace-normal text-[11px] text-red-600">{mailNote.text}</span>}
    </span>
  );
}

/* ------------------------------------------------------------------------
 * One registration as a card (phones only)
 *
 * Shows the same details as a table row, stacked so nothing has to scroll
 * sideways: who they are and their check-in status on top, then their
 * ticket, the first few form answers as "label: answer" lines, when they
 * registered, and the ticket buttons (view / copy link / resend email).
 * ---------------------------------------------------------------------- */
function AttendeeCard({ row: r, columns }: { row: AttendeeRow; columns: AttendeeFieldMeta[] }) {
  return (
    <li className="p-4">
      {/* Photo or initial, name and email, with the status pill on the right. */}
      <div className="flex items-start gap-3">
        {r.photoUrl ? (
          <img src={r.photoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-500">
            {(r.name || "?").charAt(0).toUpperCase()}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="break-words font-medium text-slate-900">{r.name || "—"}</p>
          <p className="break-all text-[13px] text-slate-500">{r.email || "—"}</p>
        </div>

        <span className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[r.status] ?? ""}`}>
          {STATUS_LABELS[r.status] ?? r.status}
        </span>
      </div>

      {/* Ticket, answers and registration time. */}
      <dl className="mt-3 space-y-1.5 text-[13px]">
        <div className="flex gap-2">
          <dt className="w-24 shrink-0 text-slate-400">Ticket</dt>
          <dd className="min-w-0 break-words text-slate-700">
            {r.ticketTitle}
            {r.ticketNumber && <span className="ml-2 font-mono text-[11px] text-slate-400">{r.ticketNumber}</span>}
          </dd>
        </div>

        {columns.map((f) =>
          r.answers[f.id] ? (
            <div key={f.id} className="flex gap-2">
              <dt className="w-24 shrink-0 break-words text-slate-400">{f.label}</dt>
              <dd className="min-w-0 break-words text-slate-700">{r.answers[f.id]}</dd>
            </div>
          ) : null,
        )}

        <div className="flex gap-2">
          <dt className="w-24 shrink-0 text-slate-400">Registered</dt>
          <dd className="min-w-0 text-slate-700">{formatDateTime(new Date(r.createdAt))}</dd>
        </div>
      </dl>

      {/* Ticket buttons, nudged left so their text lines up with the details above. */}
      <div className="-ml-2 mt-2">
        <TicketLinkActions ticketId={r.id} hasEmail={Boolean(r.email)} />
      </div>
    </li>
  );
}

/** Filter choices for one field, built from the answers people actually gave. */
function choicesFor(field: AttendeeFieldMeta, rows: AttendeeRow[]) {
  const values = new Map<string, number>();
  for (const r of rows) {
    const v = r.answers[field.id];
    if (!v) continue;
    const parts = field.type === "checkbox" ? v.split(",").map((s) => s.trim()).filter(Boolean) : [v];
    for (const p of parts) values.set(p, (values.get(p) ?? 0) + 1);
  }
  const sorted = [...values.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));

  if (field.type !== "linked") return { flat: sorted, groups: [] as { group: string; count: number; items: [string, number][] }[] };

  const groups = new Map<string, { count: number; items: [string, number][] }>();
  for (const [value, count] of sorted) {
    const at = value.indexOf(LINK_SEP);
    const group = at < 0 ? value : value.slice(0, at);
    const g = groups.get(group) ?? { count: 0, items: [] };
    g.count += count;
    g.items.push([value, count]);
    groups.set(group, g);
  }
  return { flat: [], groups: [...groups.entries()].map(([group, g]) => ({ group, ...g })) };
}

export function AttendeesTable({
  eventId,
  rows,
  fields,
  ticketTypes,
  total,
  nameLabel,
  emailLabel,
}: {
  eventId: string;
  rows: AttendeeRow[];
  fields: AttendeeFieldMeta[];
  ticketTypes: { id: string; title: string }[];
  /** All registrations; can exceed rows.length on very large events. */
  total: number;
  nameLabel: string;
  emailLabel: string;
}) {
  const [filters, setFilters] = useState<AttendeeFilters>({ answers: {} });
  const [shown, setShown] = useState(PAGE);

  const filterFields = useMemo(() => fields.filter((f) => FILTERABLE_TYPES.has(f.type)), [fields]);
  const choices = useMemo(() => new Map(filterFields.map((f) => [f.id, choicesFor(f, rows)])), [filterFields, rows]);
  const columns = useMemo(() => fields.filter((f) => f.type !== "photo").slice(0, 4), [fields]);

  const matching = useMemo(() => rows.filter((r) => matchesAttendee(r, filters, fields)), [rows, filters, fields]);
  const active =
    !!filters.q?.trim() || !!filters.ticket || !!filters.status || Object.values(filters.answers ?? {}).some(Boolean);

  const set = (patch: Partial<AttendeeFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setShown(PAGE);
  };
  const setAnswer = (id: string, value: string) => set({ answers: { ...filters.answers, [id]: value } });

  const params = filtersToParams(filters);
  const exportHref = (format: "xlsx" | "csv") => {
    const p = new URLSearchParams(params);
    p.set("format", format);
    return `/api/events/${eventId}/attendees?${p.toString()}`;
  };
  const exportCount = active ? matching.length : total;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">Registrations</h2>
          <p className="mt-1 text-sm text-slate-500">
            {total === 0
              ? "No one has registered yet."
              : active
                ? `${matching.length} of ${rows.length} match`
                : `${total} registration${total === 1 ? "" : "s"}`}
          </p>
        </div>
        {total > 0 && (
          <div className="flex flex-wrap gap-2">
            <a
              href={exportHref("xlsx")}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-ink-800 px-4 text-sm font-medium text-white transition-colors hover:bg-ink-700"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {active ? `Export ${exportCount} to Excel` : "Export to Excel"}
            </a>
            <a
              href={exportHref("csv")}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              CSV
            </a>
          </div>
        )}
      </div>

      {total > 0 && (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={filters.q ?? ""}
              onChange={(e) => set({ q: e.target.value })}
              placeholder={`Search ${nameLabel.toLowerCase()}, ${emailLabel.toLowerCase()}, ticket number or any answer`}
              aria-label="Search registrations"
              className="h-10 w-full rounded-[10px] border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-ink-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white"
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {ticketTypes.length > 1 && (
              <select aria-label="Ticket type" className={selectClass} value={filters.ticket ?? ""} onChange={(e) => set({ ticket: e.target.value || undefined })}>
                <option value="">All tickets</option>
                {ticketTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            )}
            <select aria-label="Check-in status" className={selectClass} value={filters.status ?? ""} onChange={(e) => set({ status: e.target.value || undefined })}>
              <option value="">Any status</option>
              <option value="CHECKED_IN">Checked in</option>
              <option value="VALID">Not checked in</option>
            </select>

            {filterFields.map((f) => {
              const c = choices.get(f.id)!;
              if (!c.flat.length && !c.groups.length) return null;
              return (
                <select
                  key={f.id}
                  aria-label={f.label}
                  className={cn(selectClass, "sm:max-w-[260px]", filters.answers?.[f.id] && "border-violet-400 bg-violet-50")}
                  value={filters.answers?.[f.id] ?? ""}
                  onChange={(e) => setAnswer(f.id, e.target.value)}
                >
                  <option value="">{`${f.label}: all`}</option>
                  {f.type === "linked"
                    ? c.groups.map((g) => (
                        <optgroup key={g.group} label={g.group}>
                          <option value={`${GROUP_PREFIX}${g.group}`}>{`All of ${g.group} (${g.count})`}</option>
                          {g.items.map(([value, count]) => (
                            <option key={value} value={value}>
                              {`${value.slice(g.group.length + LINK_SEP.length) || value} (${count})`}
                            </option>
                          ))}
                        </optgroup>
                      ))
                    : c.flat.map(([value, count]) => (
                        <option key={value} value={value}>
                          {`${value} (${count})`}
                        </option>
                      ))}
                </select>
              );
            })}

            {active && (
              <button
                type="button"
                onClick={() => {
                  setFilters({ answers: {} });
                  setShown(PAGE);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] px-3 text-sm text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink-800"
              >
                <X className="h-4 w-4" /> Clear
              </button>
            )}
          </div>
        </div>
      )}

      {total > rows.length && (
        <p className="mt-3 text-[13px] text-slate-500">
          Showing the latest {rows.length.toLocaleString()} of {total.toLocaleString()} here. Exports include everyone.
        </p>
      )}

      {matching.length > 0 ? (
        <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200">
          {/*
            Phones (below md): one card per registration.
            The full table has 8+ columns, which on a phone meant scrolling sideways to find
            the ticket buttons or the status. The card shows the same information stacked,
            with the ticket buttons always in view.
          */}
          <ul className="divide-y divide-slate-100 bg-white md:hidden">
            {matching.slice(0, shown).map((r) => (
              <AttendeeCard key={r.id} row={r} columns={columns} />
            ))}
          </ul>

          {/* Tablets and desktops (md and up): the original table, scrolling sideways if it must. */}
          <div className="hidden overflow-x-auto overscroll-x-contain md:block">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">{nameLabel}</th>
                  <th className="px-4 py-3 font-medium">{emailLabel}</th>
                  <th className="px-4 py-3 font-medium">Ticket</th>
                  <th className="px-4 py-3 font-medium">Ticket link</th>
                  {columns.map((f) => (
                    <th key={f.id} className="px-4 py-3 font-medium">
                      {f.label}
                    </th>
                  ))}
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {matching.slice(0, shown).map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      <span className="flex items-center gap-2.5">
                        {r.photoUrl ? (
                          <img src={r.photoUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                        ) : (
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-500">
                            {(r.name || "?").charAt(0).toUpperCase()}
                          </span>
                        )}
                        {r.name || "—"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{r.email || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {r.ticketTitle}
                      {r.ticketNumber && <span className="ml-2 font-mono text-[11px] text-slate-400">{r.ticketNumber}</span>}
                    </td>
                    {/* Open or copy this attendee's own ticket page. */}
                    <td className="whitespace-nowrap px-2 py-2">
                      <TicketLinkActions ticketId={r.id} hasEmail={Boolean(r.email)} />
                    </td>
                    {columns.map((f) => (
                      <td key={f.id} title={r.answers[f.id]} className="max-w-[220px] truncate px-4 py-3 text-slate-600">
                        {r.answers[f.id] || "—"}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[r.status] ?? ""}`}>
                        {STATUS_LABELS[r.status] ?? r.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDateTime(new Date(r.createdAt))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {matching.length > shown && (
            <div className="border-t border-slate-100 bg-white p-3 text-center">
              <button
                type="button"
                onClick={() => setShown((n) => n + PAGE)}
                className="rounded-[10px] px-4 py-2 text-sm font-medium text-violet-700 transition-colors hover:bg-violet-50"
              >
                Show {Math.min(PAGE, matching.length - shown)} more of {matching.length - shown}
              </button>
            </div>
          )}
        </div>
      ) : (
        total > 0 && (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No registrations match. Try a different search or clear the filters.
          </p>
        )
      )}
    </div>
  );
}

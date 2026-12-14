import { LINK_SEP } from "@/lib/event-details";

/** One registration as the dashboard table and the exports see it. */
export interface AttendeeRow {
  id: string;
  ticketNumber: string | null;
  name: string;
  email: string;
  ticketTypeId: string;
  ticketTitle: string;
  priceKobo: number;
  status: string;
  createdAt: string;
  checkedInAt: string | null;
  photoUrl: string | null;
  /** Answers by registration field id. */
  answers: Record<string, string>;
}

export interface AttendeeFieldMeta {
  id: string;
  label: string;
  type: string;
}

export interface AttendeeFilters {
  q?: string;
  ticket?: string;
  status?: string;
  /** Field id → wanted answer. For linked fields "group:<name>" matches a whole group. */
  answers?: Record<string, string>;
}

export const STATUS_LABELS: Record<string, string> = {
  VALID: "Not checked in",
  CHECKED_IN: "Checked in",
  REFUNDED: "Refunded",
  VOID: "Void",
};

/** Field types that get a filter dropdown. */
export const FILTERABLE_TYPES = new Set(["select", "radio", "checkbox", "linked"]);

export const GROUP_PREFIX = "group:";

export function matchesAttendee(row: AttendeeRow, f: AttendeeFilters, fields: AttendeeFieldMeta[]) {
  if (f.ticket && row.ticketTypeId !== f.ticket) return false;
  if (f.status && row.status !== f.status) return false;

  for (const [fieldId, wanted] of Object.entries(f.answers ?? {})) {
    if (!wanted) continue;
    const value = row.answers[fieldId] ?? "";
    const type = fields.find((x) => x.id === fieldId)?.type;
    if (wanted.startsWith(GROUP_PREFIX)) {
      if (!value.startsWith(`${wanted.slice(GROUP_PREFIX.length)}${LINK_SEP}`)) return false;
    } else if (type === "checkbox") {
      if (!value.split(",").map((s) => s.trim()).includes(wanted)) return false;
    } else if (value !== wanted) {
      return false;
    }
  }

  const q = f.q?.trim().toLowerCase();
  if (q) {
    const haystack = [row.name, row.email, row.ticketNumber ?? "", row.ticketTitle, ...Object.values(row.answers)]
      .join(" ")
      .toLowerCase();
    if (!q.split(/\s+/).every((word) => haystack.includes(word))) return false;
  }
  return true;
}

export function filtersToParams(f: AttendeeFilters) {
  const p = new URLSearchParams();
  if (f.q?.trim()) p.set("q", f.q.trim());
  if (f.ticket) p.set("ticket", f.ticket);
  if (f.status) p.set("status", f.status);
  for (const [id, v] of Object.entries(f.answers ?? {})) if (v) p.set(`a.${id}`, v);
  return p;
}

export function paramsToFilters(p: URLSearchParams): AttendeeFilters {
  const answers: Record<string, string> = {};
  for (const [k, v] of p.entries()) if (k.startsWith("a.") && v) answers[k.slice(2)] = v;
  return {
    q: p.get("q") ?? undefined,
    ticket: p.get("ticket") ?? undefined,
    status: p.get("status") ?? undefined,
    answers,
  };
}

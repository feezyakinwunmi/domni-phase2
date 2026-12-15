"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Search, UserCheck, X } from "lucide-react";
import type { CheckinResponse } from "@/app/api/tickets/checkin/route";
import type { CheckinSearchMatch, CheckinSearchResponse } from "@/app/api/tickets/checkin/search/route";

/* ==========================================================================
 * AttendeeLookup
 *
 * "Find by name or email" box on the ticket scanner page.
 *
 * For attendees who have nothing to scan (never downloaded the ticket, or
 * the email never arrived). They tell staff their name or email, staff
 * search it here, pick the right person and tap "Mark present".
 *
 * HOW IT FLOWS
 *   1. Staff type at least 2 letters. We wait a moment after the last key
 *      (DEBOUNCE_MS) and then search this event's tickets.
 *   2. Each match shows name, email, ticket type and ticket number, so two
 *      people with the same name can be told apart.
 *   3. "Mark present" asks once more ("Yes, mark present" / "Cancel"),
 *      because a wrong tap would block the real ticket holder later.
 *   4. The actual check-in is done by the parent page (onCheckIn), which
 *      calls the same POST /api/tickets/checkin route the camera uses.
 *      A second check-in of the same ticket is refused there.
 * ========================================================================== */

/** Wait this long after the last key press before searching. */
const DEBOUNCE_MS = 300;

/** Must match MIN_QUERY_LENGTH in the search route. */
const MIN_QUERY_LENGTH = 2;

type Props = {
  eventId: string;
  /** Checks one ticket in by id and returns the server's answer. */
  onCheckIn: (ticketId: string) => Promise<CheckinResponse>;
};

/** What happened the last time staff tried to check a given row in. */
type RowNote = { tone: "ok" | "warn" | "bad"; text: string };

export function AttendeeLookup({ eventId, onCheckIn }: Props) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<CheckinSearchMatch[]>([]);
  const [moreThanShown, setMoreThanShown] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Row waiting for the "Yes, mark present" confirmation.
  const [confirmId, setConfirmId] = useState<string | null>(null);
  // Row currently being checked in (shows a spinner).
  const [savingId, setSavingId] = useState<string | null>(null);
  // Result message per row, e.g. "Checked in" or "Already checked in".
  const [notes, setNotes] = useState<Record<string, RowNote>>({});

  const inputRef = useRef<HTMLInputElement>(null);

  /* ---------------------------------------------------------------- *
   * Search as staff type (debounced; older requests are cancelled so
   * a slow answer can never overwrite a newer one).
   * ---------------------------------------------------------------- */
  useEffect(() => {
    const q = query.trim();
    setConfirmId(null);

    if (q.length < MIN_QUERY_LENGTH) {
      setMatches([]);
      setMoreThanShown(false);
      setSearchError(null);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const params = new URLSearchParams({ eventId, q });
        const res = await fetch(`/api/tickets/checkin/search?${params}`, { signal: controller.signal });
        const data: CheckinSearchResponse = await res.json();
        if (data.ok) {
          setMatches(data.matches);
          setMoreThanShown(data.moreThanShown);
        } else {
          setMatches([]);
          setSearchError(data.message);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") setSearchError("Network error. Check your connection.");
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, eventId]);

  /* ---------------------------------------------------------------- *
   * Mark one ticket present (after the confirmation tap).
   * ---------------------------------------------------------------- */
  async function markPresent(match: CheckinSearchMatch) {
    setSavingId(match.ticketId);
    setConfirmId(null);
    try {
      const res = await onCheckIn(match.ticketId);

      // Turn the server's answer into a short note under the row.
      const note: RowNote =
        res.result === "admitted"
          ? { tone: "ok", text: "Checked in" }
          : res.result === "already"
            ? { tone: "warn", text: res.checkedInAt ? `Already checked in ${res.checkedInAt}` : "Already checked in" }
            : { tone: "bad", text: res.message };
      setNotes((n) => ({ ...n, [match.ticketId]: note }));

      // Admitted or already in: show the row as checked in from now on.
      if (res.result === "admitted" || res.result === "already") {
        setMatches((list) =>
          list.map((m) =>
            m.ticketId === match.ticketId
              ? { ...m, status: "CHECKED_IN", checkedInAt: m.checkedInAt ?? res.checkedInAt ?? "just now" }
              : m,
          ),
        );
      }
    } finally {
      setSavingId(null);
    }
  }

  const q = query.trim();

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4">
      {/* ---------- Heading ---------- */}
      <div className="mb-3">
        <h2 className="text-base font-semibold text-slate-900">No ticket to scan?</h2>
        <p className="text-sm text-slate-500">Ask for their name or email, search it, then mark them present.</p>
      </div>

      {/* ---------- Search box ---------- */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name or email"
          aria-label="Search attendees by name or email"
          className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-10 text-base placeholder:text-slate-400"
        />
        {/* Spinner while searching, clear button otherwise. */}
        {searching ? (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />
        ) : (
          query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* ---------- Messages ---------- */}
      {searchError && <p className="mt-3 text-sm text-red-600">{searchError}</p>}

      {q.length >= MIN_QUERY_LENGTH && !searching && !searchError && matches.length === 0 && (
        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          No ticket for this event matches “{q}”. Try part of the name, or the email they registered with.
        </p>
      )}

      {/* ---------- Results ---------- */}
      {matches.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100" aria-live="polite">
          {matches.map((m) => {
            const note = notes[m.ticketId];
            const isIn = m.status === "CHECKED_IN";
            const isDead = m.status === "VOID" || m.status === "REFUNDED";

            return (
              <li key={m.ticketId} className="py-3">
                <div className="flex items-start gap-3">
                  {/* Photo if the attendee uploaded one, else initials. */}
                  {m.photoUrl ? (
                    <img src={m.photoUrl} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-sm font-semibold text-violet-700">
                      {initials(m.name)}
                    </span>
                  )}

                  {/* Who they are. */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{m.name}</p>
                    {m.email && <p className="truncate text-sm text-slate-500">{m.email}</p>}
                    <p className="mt-0.5 text-xs text-slate-500">
                      {m.ticketType}
                      {m.ticketNumber && <span className="ml-1 font-mono">· {m.ticketNumber}</span>}
                    </p>
                  </div>

                  {/* Status or action. */}
                  <div className="shrink-0">
                    {isIn ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        <Check className="h-3.5 w-3.5" /> Checked in
                      </span>
                    ) : isDead ? (
                      <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                        {m.status === "VOID" ? "Void" : "Refunded"}
                      </span>
                    ) : savingId === m.ticketId ? (
                      <span className="inline-flex h-10 items-center gap-1 px-3 text-sm text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin" /> Saving
                      </span>
                    ) : (
                      confirmId !== m.ticketId && (
                        <button
                          type="button"
                          onClick={() => setConfirmId(m.ticketId)}
                          disabled={savingId !== null}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-violet-600 px-3 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          <UserCheck className="h-4 w-4" /> Mark present
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* When they were checked in. */}
                {isIn && m.checkedInAt && !note && (
                  <p className="mt-1 pl-14 text-xs text-slate-500">Checked in {m.checkedInAt}</p>
                )}

                {/* Second tap to confirm: protects the real ticket holder from a mis-tap. */}
                {confirmId === m.ticketId && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-violet-50 p-3 sm:pl-14">
                    <p className="w-full text-sm text-violet-900 sm:w-auto sm:flex-1">
                      Mark <strong>{m.name}</strong> present?
                    </p>
                    <button
                      type="button"
                      onClick={() => markPresent(m)}
                      className="h-10 flex-1 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white sm:flex-none"
                    >
                      Yes, mark present
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(null)}
                      className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 sm:flex-none"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* Result of the last attempt on this row. */}
                {note && (
                  <p
                    className={`mt-1 pl-14 text-xs font-medium ${
                      note.tone === "ok" ? "text-emerald-700" : note.tone === "warn" ? "text-amber-700" : "text-red-700"
                    }`}
                  >
                    {note.text}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {moreThanShown && (
        <p className="mt-2 text-xs text-slate-500">More people match. Type more of the name or email to narrow it down.</p>
      )}
    </section>
  );
}

/** "Akinwunmi Femi" -> "AF"; "guest" -> "G". */
function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0]?.[0] ?? "?");
  return letters.toUpperCase();
}

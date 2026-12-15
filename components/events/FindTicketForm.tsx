"use client";

import { useState, useTransition } from "react";
import { ExternalLink, Loader2, Ticket } from "lucide-react";
import { Input } from "@/components/ui/input";
import { findMyTicket, type FindTicketResult } from "@/lib/actions/find-ticket";

/* ==========================================================================
 * "Lost your ticket?" form, shown under the tickets on the event page.
 *
 *   askPhone      the event has a Phone question: email + phone shows the
 *                 ticket on screen straight away.
 *   emailEnabled  ticket emails are set up: email alone sends the link.
 *
 * The server (lib/actions/find-ticket.ts) does all the checking; this form
 * only collects the details and shows the answer.
 * ========================================================================== */
export function FindTicketForm({
  eventId,
  askPhone,
  phoneLabel,
  emailLabel,
}: {
  eventId: string;
  askPhone: boolean;
  phoneLabel: string;
  emailLabel: string;
}) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<FindTicketResult | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return; // double-tap guard
    setResult(null);
    startTransition(async () => setResult(await findMyTicket({ eventId, email, phone: askPhone ? phone : undefined })));
  }

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="flex items-center gap-2 text-base font-semibold text-ink-800">
        <Ticket className="h-4 w-4 text-violet-500" />
        Already registered? Get your ticket again
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        {askPhone
          ? `Enter the ${emailLabel.toLowerCase()} and ${phoneLabel.toLowerCase()} you registered with.`
          : `Enter the ${emailLabel.toLowerCase()} you registered with and we'll email your ticket to it.`}
      </p>

      <form onSubmit={submit} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Input
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder={emailLabel}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {askPhone && (
          <Input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={phoneLabel}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        )}
        <button
          type="submit"
          disabled={pending}
          className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-violet-500 px-5 text-sm font-medium text-white transition-colors hover:bg-violet-600 disabled:opacity-70"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {pending ? "Checking" : "Get my ticket"}
        </button>
      </form>

      {/* Tickets found: one button per ticket, opening its ticket page. */}
      {result?.status === "found" && (
        <ul className="mt-4 space-y-2">
          {result.tickets.map((t) => (
            <li key={t.id}>
              <a
                href={`/tickets/success?id=${encodeURIComponent(t.id)}`}
                className="flex items-center justify-between rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-medium text-violet-800 transition-colors hover:bg-violet-100"
              >
                <span>
                  {t.title}
                  {t.ticketNumber && <span className="ml-2 font-mono text-xs text-violet-500">{t.ticketNumber}</span>}
                </span>
                <span className="inline-flex items-center gap-1">
                  Open ticket <ExternalLink className="h-3.5 w-3.5" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {result?.status === "sent" && <p className="mt-4 text-sm text-emerald-700">{result.message}</p>}
      {result?.status === "error" && <p className="mt-4 text-sm text-red-600">{result.message}</p>}
    </section>
  );
}

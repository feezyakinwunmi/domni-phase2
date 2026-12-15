"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BellRing, Loader2, MailCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AlertChoices, type AlertChoiceState } from "@/components/alerts/AlertChoices";
import { subscribeToAlerts } from "@/lib/actions/alerts";
import type { AlertOption } from "@/lib/alerts/options";

/* ==========================================================================
 * The public "Get new-event alerts" form on /alerts.
 *
 * Collects an email, what they want to hear about, optional WhatsApp, and
 * an explicit tick for consent. The server (lib/actions/alerts.ts) does
 * all the checking and always answers "check your inbox": nothing is
 * sent to them until they click the confirm link in that email.
 * ========================================================================== */

export function AlertSignupForm({
  cityOptions,
  categoryOptions,
  whatsappLive,
  available,
}: {
  cityOptions: AlertOption[];
  categoryOptions: AlertOption[];
  whatsappLive: boolean;
  /** False until the database tables and email are set up. */
  available: boolean;
}) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot, hidden from people
  const [choices, setChoices] = useState<AlertChoiceState>({
    cities: [],
    categories: [],
    whatsappOptIn: false,
    whatsappNumber: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return; // double-tap guard
    setError(null);
    startTransition(async () => {
      const res = await subscribeToAlerts({ email, consent: consent as true, website, ...choices });
      if (res.ok) setDone(res.message);
      else setError(res.error);
    });
  }

  return (
    <AnimatePresence mode="wait">
      {done ? (
        /* ---------------- Success: check your inbox ---------------- */
        <motion.div
          key="done"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center rounded-3xl border border-violet-100 bg-white p-8 text-center shadow-soft"
        >
          <motion.span
            initial={{ rotate: -12, scale: 0.6 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 14 }}
            className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-600"
          >
            <MailCheck className="h-7 w-7" />
          </motion.span>
          <h2 className="mt-4 font-display text-2xl font-medium text-ink-800">Almost there</h2>
          <p className="mt-2 max-w-sm text-[15px] leading-6 text-slate-500">{done}</p>
          <p className="mt-4 text-xs text-slate-400">Can't see it? Check your spam or promotions folder.</p>
        </motion.div>
      ) : (
        /* ---------------- The form ---------------- */
        <motion.form
          key="form"
          onSubmit={submit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="rounded-3xl border border-slate-100 bg-white p-6 shadow-soft sm:p-8"
        >
          <label className="block text-sm font-semibold text-ink-800" htmlFor="alert-email">
            Your email
          </label>
          <Input
            id="alert-email"
            className="mt-2"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            maxLength={200}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          {/* Honeypot: off-screen, skipped by keyboards and screen readers. */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="absolute left-[-9999px] h-0 w-0 opacity-0"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />

          <div className="mt-7">
            <AlertChoices
              value={choices}
              onChange={setChoices}
              cityOptions={cityOptions}
              categoryOptions={categoryOptions}
              whatsappLive={whatsappLive}
            />
          </div>

          {/* Explicit consent: unticked by default, required to submit. */}
          <label className="mt-6 flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-violet-600"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span className="text-[13px] leading-snug text-slate-600">
              Email me when a new event is published on Domnine that matches what I picked. I can unsubscribe at any
              time from any alert.
            </span>
          </label>

          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" className="mt-6 w-full" disabled={pending || !available || !consent}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}
            {available ? "Get event alerts" : "Event alerts are coming soon"}
          </Button>
          <p className="mt-3 text-center text-xs text-slate-400">
            We'll email you a link to confirm. Nothing is sent until you click it.
          </p>
        </motion.form>
      )}
    </AnimatePresence>
  );
}

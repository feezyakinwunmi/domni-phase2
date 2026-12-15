"use client";

import { useState, useTransition } from "react";
import { motion } from "framer-motion";
import { BellOff, BellRing, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertChoices, type AlertChoiceState } from "@/components/alerts/AlertChoices";
import { resubscribeToAlerts, unsubscribeFromAlerts, updateAlertPrefs } from "@/lib/actions/alerts";
import type { AlertOption } from "@/lib/alerts/options";

/* ==========================================================================
 * /alerts/manage: change what you follow, switch alerts off or back on.
 *
 * Opened from the link in any alert or "manage" email. The secret token
 * in that link is what lets the page change this subscription; nobody
 * needs to log in.
 * ========================================================================== */

export function ManageAlertsForm({
  token,
  email,
  initial,
  initialActive,
  cityOptions,
  categoryOptions,
  whatsappLive,
}: {
  token: string;
  email: string;
  initial: AlertChoiceState;
  initialActive: boolean;
  cityOptions: AlertOption[];
  categoryOptions: AlertOption[];
  whatsappLive: boolean;
}) {
  const [choices, setChoices] = useState(initial);
  const [active, setActive] = useState(initialActive);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  /** Runs one action, then shows its error or a short "Saved". */
  function run(action: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    if (pending) return;
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) return setError(res.error ?? "Something went wrong.");
      after?.();
      setSaved(true);
    });
  }

  return (
    <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
      {/* Status line */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Alerts for</p>
          <p className="text-[15px] font-medium text-ink-800">{email}</p>
        </div>
        <span
          className={
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold " +
            (active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")
          }
        >
          {active ? <BellRing className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
          {active ? "On" : "Off"}
        </span>
      </div>

      <div className="mt-6">
        <AlertChoices
          value={choices}
          onChange={(next) => {
            setChoices(next);
            setSaved(false);
          }}
          cityOptions={cityOptions}
          categoryOptions={categoryOptions}
          whatsappLive={whatsappLive}
        />
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="button" size="lg" disabled={pending} onClick={() => run(() => updateAlertPrefs(token, choices))}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Save changes
        </Button>

        {active ? (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={pending}
            onClick={() => run(() => unsubscribeFromAlerts(token), () => setActive(false))}
          >
            <BellOff className="h-4 w-4" />
            Unsubscribe from all alerts
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={pending}
            onClick={() => run(() => resubscribeToAlerts(token), () => setActive(true))}
          >
            <BellRing className="h-4 w-4" />
            Turn alerts back on
          </Button>
        )}

        {saved && (
          <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="text-sm font-medium text-emerald-600">
            Saved
          </motion.span>
        )}
      </div>
    </div>
  );
}

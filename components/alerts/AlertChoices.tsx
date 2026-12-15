"use client";

import { motion } from "framer-motion";
import { Check, MapPin, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { AlertOption } from "@/lib/alerts/options";

/* ==========================================================================
 * The "what do you want to hear about?" part of the alert forms, shared by
 * the sign-up form (/alerts) and the manage page (/alerts/manage).
 *
 *   - Cities as tappable chips. None picked = "anywhere".
 *   - Kinds of event as chips. None picked = "every kind".
 *   - An optional WhatsApp number with its own tick box, because WhatsApp
 *     is a separate permission from email.
 *
 * Purely visual: the parent form owns the state and does the saving.
 * ========================================================================== */

export type AlertChoiceState = {
  cities: string[];
  categories: string[];
  whatsappOptIn: boolean;
  whatsappNumber: string;
};

export function AlertChoices({
  value,
  onChange,
  cityOptions,
  categoryOptions,
  whatsappLive,
}: {
  value: AlertChoiceState;
  onChange: (next: AlertChoiceState) => void;
  cityOptions: AlertOption[];
  categoryOptions: AlertOption[];
  /** False until WhatsApp sending is switched on; the form then says "coming soon". */
  whatsappLive: boolean;
}) {
  /** Adds or removes one key from a list. */
  const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  return (
    <div className="space-y-7">
      {/* ---------------- Cities ---------------- */}
      <ChipGroup
        icon={<MapPin className="h-4 w-4" />}
        title="Where?"
        hint={value.cities.length ? `${value.cities.length} picked` : "Nothing picked = events anywhere"}
        options={cityOptions}
        selected={value.cities}
        onToggle={(key) => onChange({ ...value, cities: toggle(value.cities, key) })}
        onClear={() => onChange({ ...value, cities: [] })}
        clearLabel="Anywhere"
      />

      {/* ---------------- Kinds of event ---------------- */}
      <ChipGroup
        icon={<Sparkles className="h-4 w-4" />}
        title="What kind of events?"
        hint={value.categories.length ? `${value.categories.length} picked` : "Nothing picked = every kind"}
        options={categoryOptions}
        selected={value.categories}
        onToggle={(key) => onChange({ ...value, categories: toggle(value.categories, key) })}
        onClear={() => onChange({ ...value, categories: [] })}
        clearLabel="Every kind"
      />

      {/* ---------------- WhatsApp (optional) ---------------- */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 accent-violet-600"
            checked={value.whatsappOptIn}
            onChange={(e) => onChange({ ...value, whatsappOptIn: e.target.checked })}
          />
          <span>
            <span className="block text-sm font-medium text-ink-800">Also send alerts to my WhatsApp</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-slate-500">
              {whatsappLive
                ? "One message per new event that matches. Tap “Stop promotions” in the chat, or change it here, to end them."
                : "WhatsApp alerts are coming soon. Leave your number and we'll start them as soon as they're ready."}
            </span>
          </span>
        </label>

        {value.whatsappOptIn && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 pl-7">
            <Input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="WhatsApp number, e.g. 0801 234 5678"
              value={value.whatsappNumber}
              maxLength={30}
              onChange={(e) => onChange({ ...value, whatsappNumber: e.target.value })}
            />
          </motion.div>
        )}
      </div>
    </div>
  );
}

/** One titled group of tappable chips with an "Anywhere / Every kind" chip first. */
function ChipGroup({
  icon,
  title,
  hint,
  options,
  selected,
  onToggle,
  onClear,
  clearLabel,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  options: AlertOption[];
  selected: string[];
  onToggle: (key: string) => void;
  onClear: () => void;
  clearLabel: string;
}) {
  return (
    <fieldset>
      <legend className="flex w-full items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-ink-800">
          <span className="text-violet-500">{icon}</span>
          {title}
        </span>
        <span className="text-xs text-slate-400">{hint}</span>
      </legend>

      <div className="mt-3 flex flex-wrap gap-2">
        <Chip active={selected.length === 0} onClick={onClear}>
          {clearLabel}
        </Chip>
        {options.map((o) => (
          <Chip key={o.key} active={selected.includes(o.key)} onClick={() => onToggle(o.key)}>
            {o.label}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      whileTap={{ scale: 0.94 }}
      layout
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
        active
          ? "border-violet-500 bg-violet-500 text-white shadow-[0_6px_16px_-8px_rgba(124,58,237,0.7)]"
          : "border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:text-ink-800"
      )}
    >
      {active && <Check className="h-3.5 w-3.5" />}
      {children}
    </motion.button>
  );
}

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { startNavProgress } from "@/components/ui/nav-progress";
import { cn } from "@/lib/utils";

/** "Pick a date" chip: applies as soon as a date is chosen, keeping the other filters. */
export function DateFilter({ value, label }: { value: string; label: string }) {
  const router = useRouter();
  const params = useSearchParams();

  function apply(on: string) {
    const next = new URLSearchParams(params.toString());
    next.delete("page");
    next.delete("when");
    if (on) next.set("on", on);
    else next.delete("on");
    startNavProgress();
    router.push(`/events${next.toString() ? `?${next}` : ""}`, { scroll: false });
  }

  return (
    <label
      className={cn(
        "relative flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm transition-colors",
        value ? "border-ink-800 bg-ink-800 text-white" : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-ink-800"
      )}
    >
      <CalendarDays className="h-4 w-4" strokeWidth={1.75} />
      <span className="whitespace-nowrap">{label || "Pick a date"}</span>
      <input
        type="date"
        defaultValue={value}
        key={value}
        aria-label="Pick a date"
        onChange={(e) => apply(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  );
}

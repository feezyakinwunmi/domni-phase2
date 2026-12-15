import Link from "next/link";
import { ArrowRight, BellRing } from "lucide-react";

/* ==========================================================================
 * "Get alerts for new events" banner. Shown under the event list on
 * /events (and anywhere else that wants it). Links to the sign-up page.
 * ========================================================================== */

export function AlertsCta({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/alerts"
      className={
        "group relative flex flex-col gap-4 overflow-hidden rounded-3xl bg-ink-800 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8 " +
        className
      }
    >
      {/* Soft glow that grows on hover. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-violet-600/40 blur-3xl transition-transform duration-700 group-hover:scale-125"
      />
      <span className="relative flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-violet-200">
          <BellRing className="h-6 w-6 transition-transform duration-300 group-hover:rotate-12" />
        </span>
        <span>
          <span className="block font-display text-xl font-medium">Hear about new events first</span>
          <span className="mt-1 block text-sm text-white/70">
            Pick your city and what you're into. We'll email you when a matching event goes live.
          </span>
        </span>
      </span>
      <span className="relative inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-[10px] bg-white px-5 text-sm font-medium text-ink-800 sm:self-auto">
        Get event alerts
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

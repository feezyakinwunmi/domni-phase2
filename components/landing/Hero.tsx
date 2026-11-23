import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { LiveSalesCard } from "@/components/landing/LiveSalesCard";
import { PHOTOS } from "@/lib/photos";
import { cn } from "@/lib/utils";

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-ink-900 text-white">
      {/* The scene: a real crowd, darkened on the text side so the headline reads. */}
      <img
        src={PHOTOS.heroCrowd}
        alt=""
        fetchPriority="high"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-center opacity-80"
      />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(7,9,17,0.94)_0%,rgba(7,9,17,0.82)_42%,rgba(7,9,17,0.45)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-[linear-gradient(0deg,rgba(7,9,17,0.9),transparent)]" />

      <div className="mx-auto grid min-h-[min(860px,100svh)] max-w-7xl items-center gap-14 px-4 pb-20 pt-28 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pb-24 lg:pt-32">
        <div className="motion-safe:animate-[rise_500ms_cubic-bezier(0.22,1,0.36,1)_both]">
          <h1 className="max-w-[14ch] font-display text-[42px] font-medium leading-[1.04] tracking-[-0.02em] sm:text-[60px] lg:text-[72px] lg:tracking-[-0.03em]">
            Sell out your next event
          </h1>

          <p className="mt-6 max-w-[34rem] text-[17px] leading-7 text-slate-300 sm:text-lg sm:leading-8">
            Concerts, conferences, weddings, award nights, worship programmes. Sell tickets, take registrations,
            run paid voting and book sponsors from one link. Paystack pays your share straight to your bank.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" data-press className={cn(buttonVariants({ size: "lg" }), "group w-full sm:w-auto")}>
              Create your event
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/events"
              data-press
              className={cn(
                buttonVariants({ size: "lg", variant: "ghost" }),
                "w-full border border-white/20 bg-white/5 hover:border-white/40 sm:w-auto"
              )}
            >
              Find events near you
            </Link>
          </div>

          <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-6 text-sm">
            <div>
              <dt className="text-slate-400">Setup</dt>
              <dd className="mt-1 font-medium text-white">About 10 minutes</dd>
            </div>
            <div>
              <dt className="text-slate-400">Payouts</dt>
              <dd className="mt-1 font-medium text-white">To your bank</dd>
            </div>
            <div>
              <dt className="text-slate-400">To start</dt>
              <dd className="mt-1 font-medium text-white">Free</dd>
            </div>
          </dl>
        </div>

        <LiveSalesCard className="mx-auto w-full max-w-[400px] motion-safe:animate-[rise_600ms_cubic-bezier(0.22,1,0.36,1)_120ms_both] lg:mx-0 lg:justify-self-end" />
      </div>
    </section>
  );
}

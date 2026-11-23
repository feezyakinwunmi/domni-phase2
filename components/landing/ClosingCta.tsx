import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EVENT_KINDS } from "@/lib/photos";
import { cn } from "@/lib/utils";

export function ClosingCta() {
  return (
    <section className="bg-white px-4 py-20 sm:px-6 md:py-28">
      <div className="relative isolate mx-auto max-w-7xl overflow-hidden rounded-3xl bg-ink-900 px-6 py-16 text-white sm:px-12 md:py-20">
        <img src={EVENT_KINDS[3].photo} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(7,9,17,0.92)_0%,rgba(7,9,17,0.6)_60%,rgba(7,9,17,0.3)_100%)]" />
        <h2 className="max-w-[18ch] font-display text-3xl font-medium leading-tight tracking-[-0.02em] md:text-5xl">
          Your next event could be live tonight
        </h2>
        <p className="mt-4 max-w-md text-[17px] leading-7 text-slate-300">
          Create an event, add tickets and share the link. It&apos;s free until you sell a paid ticket.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/signup" data-press className={cn(buttonVariants({ size: "lg", variant: "light" }), "group")}>
            Create your event
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/events"
            data-press
            className={cn(buttonVariants({ size: "lg", variant: "ghost" }), "border border-white/20 hover:border-white/40")}
          >
            Browse events
          </Link>
        </div>
      </div>
    </section>
  );
}

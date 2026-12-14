import Link from "next/link";
import { ArrowLeft, CalendarDays, Clock3, MapPin, Ticket } from "lucide-react";
import { Backdrop, FloatingWords, OutlineMarquee, type StageEffect } from "@/components/stage/Stage";

const ACCENT = "#a99cff";

interface EventHeroProps {
  title: string;
  coverImage: string | null;
  effect: StageEffect;
  tagline?: string;
  eyebrow?: React.ReactNode;
  date: string;
  time: string;
  venue: string;
  priceLabel: string;
  ended: boolean;
}

/**
 * Top of the event page: the flyer shown whole as the front card of a slanted
 * stack, the title floating in beside it, on a dark stage tinted by the flyer.
 */
export function EventHero({ title, coverImage, effect, tagline, eyebrow, date, time, venue, priceLabel, ended }: EventHeroProps) {
  const titleWords = title.split(/\s+/).filter(Boolean).length;
  // Long titles get a smaller size so they don't swamp the hero.
  const titleSize =
    title.length > 50
      ? "text-[clamp(1.6rem,4.2vw,2.6rem)]"
      : title.length > 32
        ? "text-[clamp(1.85rem,5vw,3.1rem)]"
        : title.length > 18
          ? "text-[clamp(2.1rem,6vw,3.9rem)]"
          : "text-[clamp(2.4rem,7vw,4.75rem)]";

  return (
    <section className="relative isolate flex min-h-[100svh] flex-col lg:h-[100svh] lg:min-h-[560px] overflow-hidden bg-[#0d0c15] text-white">
      {coverImage && (
        // The flyer's own colours, blurred, as the stage light.
        <img
          src={coverImage}
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-20 h-full w-full scale-125 object-cover opacity-45 blur-3xl"
        />
      )}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-20 bg-[#0d0c15]/70" />
      <Backdrop effect={effect} accent={ACCENT} />
      <OutlineMarquee text={title} still={effect === "still"} className="bottom-4" />

      <div className="relative mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-4 pb-[92px] pt-16 sm:px-6 md:pt-20 lg:pb-10">
        <Link
          href="/events"
          className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-sm text-white/60 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          All events
        </Link>

        <div className="grid min-h-0 flex-1 content-center items-center gap-10 pt-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:grid-rows-1 lg:gap-16">
          <div className="min-w-0">
            {eyebrow && <p className="text-sm text-white/60">{eyebrow}</p>}
            <h1 className={`mt-3 font-display font-semibold leading-[1.02] tracking-tight ${titleSize}`}>
              <FloatingWords text={title} accent={ACCENT} />
            </h1>
            {tagline && (
              <p className="mt-3 max-w-xl text-lg leading-snug text-white/80 md:text-xl lg:mt-5">
                <FloatingWords text={tagline} delay={0.3 + titleWords * 0.12} />
              </p>
            )}

            <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[15px] lg:mt-8 lg:gap-y-3">
              {[
                { icon: CalendarDays, label: "Date", value: date },
                { icon: Clock3, label: "Time", value: time },
                { icon: MapPin, label: "Venue", value: venue },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-center gap-2">
                  <dt className="sr-only">{label}</dt>
                  <Icon className="h-4 w-4 shrink-0 text-white/50" strokeWidth={1.75} />
                  <dd className="text-white/90">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4 lg:mt-9">
              <a
                href="#tickets"
                data-press
                aria-disabled={ended || undefined}
                className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 text-sm font-semibold transition-colors ${
                  ended ? "pointer-events-none bg-white/10 text-white/50" : "bg-white text-ink-800 hover:bg-white/90"
                }`}
              >
                <Ticket className="h-4 w-4" />
                {ended ? "Event ended" : "Get tickets"}
              </a>
              <p className="text-sm text-white/60">
                {priceLabel.startsWith("Free") || priceLabel === "Coming soon" ? priceLabel : <>From <span className="text-base font-medium text-white">{priceLabel}</span></>}
              </p>
            </div>
          </div>

          {/* The flyer, whole, on a slanted stack. Hover fans the stack out. */}
          <div className="flex justify-center lg:justify-end">
            <div className="stage-deal group relative inline-block max-w-full">
              {coverImage ? (
                <>
                  <img
                    src={coverImage}
                    alt=""
                    aria-hidden
                    className="absolute inset-0 h-full w-full rounded-2xl object-cover opacity-50 brightness-75 transition-transform duration-700 ease-out [transform:translate(-7%,3%)_rotate(-8deg)] group-hover:[transform:translate(-13%,4%)_rotate(-12deg)]"
                  />
                  <img
                    src={coverImage}
                    alt=""
                    aria-hidden
                    className="absolute inset-0 h-full w-full rounded-2xl object-cover opacity-70 brightness-90 transition-transform duration-700 ease-out [transform:translate(6%,2%)_rotate(6deg)] group-hover:[transform:translate(12%,3%)_rotate(10deg)]"
                  />
                  <img
                    src={coverImage}
                    alt={`${title} flyer`}
                    fetchPriority="high"
                    className="relative block h-auto max-h-[calc(100svh-470px)] min-h-[180px] w-auto max-w-[76vw] rounded-2xl object-contain sm:max-w-full lg:min-h-0 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85)] ring-1 ring-white/15 transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-hover:-rotate-1 lg:max-h-[calc(100svh-190px)]"
                  />
                </>
              ) : (
                <>
                  <div aria-hidden className="absolute inset-0 rounded-2xl bg-white/5 ring-1 ring-white/10 [transform:translate(-6%,3%)_rotate(-7deg)]" />
                  <div aria-hidden className="absolute inset-0 rounded-2xl ring-1 ring-white/10 [transform:translate(5%,2%)_rotate(6deg)]" style={{ background: `color-mix(in srgb, ${ACCENT} 25%, #16141f)` }} />
                  <div className="relative flex aspect-[4/5] h-[min(calc(100svh-470px),460px)] min-h-[180px] lg:h-[min(calc(100svh-190px),520px)] flex-col justify-end rounded-2xl bg-[#1b1830] p-7 ring-1 ring-white/15">
                    <p className="font-display text-3xl font-semibold leading-tight">{title}</p>
                    <p className="mt-3 text-sm text-white/60">{date}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

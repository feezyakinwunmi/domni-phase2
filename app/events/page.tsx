import Link from "next/link";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { Suspense } from "react";
import { Search, X } from "lucide-react";
import { DateFilter } from "@/components/events/DateFilter";
import { prisma } from "@/lib/prisma";
import { EventCard } from "@/components/events/EventCard";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { cn } from "@/lib/utils";
import { AlertsCta } from "@/components/alerts/AlertsCta";

export const metadata: Metadata = {
  title: "Events — DOMN9",
  description: "Find concerts, conferences, parties, award shows and community events, and get your tickets in seconds.",
};

const PAGE_SIZE = 24;
const DAY = 86_400_000;
const LAGOS_OFFSET = 60 * 60 * 1000; // Africa/Lagos is UTC+1 all year

type When = "all" | "today" | "tomorrow" | "weekend" | "week" | "month" | "date";
type Price = "all" | "free" | "paid";
type Sort = "soonest" | "newest";

const WHEN_OPTIONS: { value: When; label: string }[] = [
  { value: "all", label: "Any date" },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "weekend", label: "This weekend" },
  { value: "week", label: "Next 7 days" },
  { value: "month", label: "This month" },
];
const PRICE_OPTIONS: { value: Price; label: string }[] = [
  { value: "all", label: "Any price" },
  { value: "free", label: "Free" },
  { value: "paid", label: "Paid" },
];
const SORT_OPTIONS: { value: Sort; label: string }[] = [
  { value: "soonest", label: "Soonest first" },
  { value: "newest", label: "Recently added" },
];

/** Midnight in Lagos for the day containing `d`, as a UTC instant. */
function lagosMidnight(d: Date) {
  const l = new Date(d.getTime() + LAGOS_OFFSET);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate()) - LAGOS_OFFSET);
}

function dateRange(when: When, on: string, now: Date): { from: Date; to: Date } | null {
  const mid = lagosMidnight(now);
  const weekday = new Date(now.getTime() + LAGOS_OFFSET).getUTCDay(); // 0 Sun … 6 Sat
  switch (when) {
    case "today":
      return { from: now, to: new Date(mid.getTime() + DAY) };
    case "tomorrow":
      return { from: new Date(mid.getTime() + DAY), to: new Date(mid.getTime() + 2 * DAY) };
    case "weekend": {
      // Friday evening to Sunday night; if it's already the weekend, from now.
      const daysToFri = weekday === 0 ? -2 : weekday === 6 ? -1 : 5 - weekday;
      const friEvening = new Date(mid.getTime() + daysToFri * DAY + 17 * 60 * 60 * 1000);
      const monday = new Date(mid.getTime() + (daysToFri + 3) * DAY);
      return { from: friEvening > now ? friEvening : now, to: monday };
    }
    case "week":
      return { from: now, to: new Date(mid.getTime() + 7 * DAY) };
    case "month": {
      const l = new Date(now.getTime() + LAGOS_OFFSET);
      const next = new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth() + 1, 1) - LAGOS_OFFSET);
      return { from: now, to: next };
    }
    case "date": {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(on);
      if (!m) return null;
      const from = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]) - LAGOS_OFFSET);
      return { from, to: new Date(from.getTime() + DAY) };
    }
    default:
      return null;
  }
}

interface EventsPageProps {
  searchParams: Promise<{ search?: string; school?: string; page?: string; when?: string; on?: string; price?: string; sort?: string }>;
}

export default async function EventsPage({ searchParams }: EventsPageProps) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const now = new Date();
  const q = (sp.search ?? "").trim().slice(0, 100);
  const s = (sp.school ?? "").trim().slice(0, 100);
  const on = /^\d{4}-\d{2}-\d{2}$/.test(sp.on ?? "") ? sp.on! : "";
  const when: When = on ? "date" : WHEN_OPTIONS.some((o) => o.value === sp.when) ? (sp.when as When) : "all";
  const price: Price = PRICE_OPTIONS.some((o) => o.value === sp.price) ? (sp.price as Price) : "all";
  const sort: Sort = sp.sort === "newest" ? "newest" : "soonest";
  const range = dateRange(when, on, now);

  // Still running or yet to start. Events with no end time count as running for 24h.
  const notOver: Prisma.EventWhereInput = {
    OR: [{ endsAt: { gte: now } }, { endsAt: null, startsAt: { gte: new Date(now.getTime() - DAY) } }],
  };
  const inRange: Prisma.EventWhereInput = range
    ? {
        startsAt: { lt: range.to },
        OR: [{ endsAt: { gte: range.from } }, { endsAt: null, startsAt: { gte: new Date(range.from.getTime() - DAY) } }],
      }
    : {};
  const priceWhere: Prisma.EventWhereInput =
    price === "free"
      ? {
          sections: { some: { ticketTypes: { some: {} } } },
          NOT: { sections: { some: { ticketTypes: { some: { priceKobo: { gt: 0 } } } } } },
        }
      : price === "paid"
        ? { sections: { some: { ticketTypes: { some: { priceKobo: { gt: 0 } } } } } }
        : {};

  const where: Prisma.EventWhereInput = {
    status: "PUBLISHED",
    AND: [
      notOver,
      inRange,
      priceWhere,
      q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
              { venue: { contains: q, mode: "insensitive" } },
              { schoolName: { contains: q, mode: "insensitive" } },
            ],
          }
        : {},
      s ? { schoolName: { contains: s, mode: "insensitive" } } : {},
    ],
  };

  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      // Default: the closest event first.
      orderBy: sort === "newest" ? [{ createdAt: "desc" }] : [{ startsAt: "asc" }, { createdAt: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        slug: true,
        title: true,
        coverImage: true,
        venue: true,
        schoolName: true,
        startsAt: true,
        featured: true,
        sections: { select: { ticketTypes: { select: { priceKobo: true, quantity: true, quantitySold: true } } } },
        _count: { select: { event_comments: true } },
      },
    }),
    prisma.event.count({ where }),
  ]);

  const current = { search: q, school: s, when: when === "date" ? "" : when === "all" ? "" : when, on, price: price === "all" ? "" : price, sort: sort === "soonest" ? "" : sort };
  const href = (patch: Partial<typeof current> & { page?: number }) => {
    const next = { ...current, ...patch };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v && k !== "page") params.set(k, String(v));
    if (patch.page && patch.page > 1) params.set("page", String(patch.page));
    const qs = params.toString();
    return qs ? `/events?${qs}` : "/events";
  };

  const filtered = Boolean(q || s || when !== "all" || price !== "all");
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const onLabel = on
    ? new Date(`${on}T12:00:00Z`).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    : "";

  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />

      <section className="bg-ink-800 px-4 pb-10 pt-28 text-white sm:px-6 md:pb-12 md:pt-32">
        <div className="mx-auto max-w-7xl">
          <h1 className="font-display text-[34px] font-medium leading-tight tracking-[-0.02em] md:text-5xl">Upcoming events</h1>
          <p className="mt-3 max-w-xl text-[15px] text-slate-300">Concerts, conferences, parties, award shows and more, soonest first.</p>

          <form className="mt-8 grid max-w-3xl gap-2 sm:grid-cols-[1fr_200px_auto]" role="search" action="/events">
            {current.when && <input type="hidden" name="when" value={current.when} />}
            {on && <input type="hidden" name="on" value={on} />}
            {current.price && <input type="hidden" name="price" value={current.price} />}
            {current.sort && <input type="hidden" name="sort" value={current.sort} />}
            <label className="relative">
              <span className="sr-only">Search events</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                name="search"
                type="search"
                defaultValue={q}
                placeholder="Event, venue or keyword"
                enterKeyHint="search"
                className="h-12 w-full rounded-[10px] bg-white pl-10 pr-3 text-sm text-ink-800 outline-none placeholder:text-slate-400 focus:ring-4 focus:ring-violet-500/30"
              />
            </label>
            <label>
              <span className="sr-only">Organizer or community</span>
              <input
                name="school"
                defaultValue={s}
                placeholder="Organizer or community"
                className="h-12 w-full rounded-[10px] bg-white px-3.5 text-sm text-ink-800 outline-none placeholder:text-slate-400 focus:ring-4 focus:ring-violet-500/30"
              />
            </label>
            <button className="h-12 rounded-[10px] bg-violet-500 px-6 text-sm font-medium text-white transition-colors hover:bg-violet-600">
              Search
            </button>
          </form>
        </div>
      </section>

      {/* Filters */}
      <div className="sticky top-16 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            {WHEN_OPTIONS.map((o) => (
              <Chip key={o.value} href={href({ when: o.value === "all" ? "" : o.value, on: "", page: 1 })} active={when === o.value}>
                {o.label}
              </Chip>
            ))}

            <Suspense fallback={null}>
              <DateFilter value={on} label={onLabel} />
            </Suspense>

            <span className="mx-1 h-5 w-px shrink-0 bg-slate-200" aria-hidden />

            {PRICE_OPTIONS.map((o) => (
              <Chip key={o.value} href={href({ price: o.value === "all" ? "" : o.value, page: 1 })} active={price === o.value}>
                {o.label}
              </Chip>
            ))}

            <span className="mx-1 h-5 w-px shrink-0 bg-slate-200" aria-hidden />

            {SORT_OPTIONS.map((o) => (
              <Chip key={o.value} href={href({ sort: o.value === "soonest" ? "" : o.value, page: 1 })} active={sort === o.value}>
                {o.label}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-10">
        <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
          <span className="tabular-nums">
            {total} event{total === 1 ? "" : "s"}
          </span>
          {filtered && (
            <Link href="/events" className="inline-flex items-center gap-1 font-medium text-violet-600 hover:text-violet-700">
              <X className="h-3.5 w-3.5" /> Clear filters
            </Link>
          )}
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <p className="text-base font-medium text-ink-800">{filtered ? "No events match these filters" : "No upcoming events yet"}</p>
            <p className="mt-2 text-sm text-slate-500">
              {filtered ? "Try another date, or clear the filters to see everything." : "New events show up here as soon as organizers publish them."}
            </p>
            {filtered && (
              <Link href="/events" className="mt-5 inline-flex h-10 items-center rounded-[10px] border border-slate-200 px-4 text-sm font-medium text-ink-800 hover:bg-slate-50">
                Show all events
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event, i) => (
              <EventCard key={event.id} event={event} priority={i < 3} />
            ))}
          </div>
        )}

        {pages > 1 && (
          <nav className="mt-10 flex items-center justify-between gap-4 text-sm" aria-label="Pages">
            {page > 1 ? (
              <Link href={href({ page: page - 1 })} className="rounded-[10px] border border-slate-200 bg-white px-4 py-2.5 font-medium text-ink-800 hover:bg-slate-50">
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="tabular-nums text-slate-500">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={href({ page: page + 1 })} className="rounded-[10px] border border-slate-200 bg-white px-4 py-2.5 font-medium text-ink-800 hover:bg-slate-50">
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}

        {/* New-event alerts sign-up (see app/alerts). */}
        <AlertsCta className="mt-12" />
      </div>

      <Footer />
    </main>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-sm transition-colors",
        active ? "border-ink-800 bg-ink-800 text-white" : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-ink-800"
      )}
    >
      {children}
    </Link>
  );
}

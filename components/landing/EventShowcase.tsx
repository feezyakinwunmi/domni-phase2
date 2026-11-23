import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { EventCard } from "@/components/events/EventCard";

/** Real upcoming events. The section hides itself when there are none. */
export async function EventShowcase() {
  const now = new Date();
  let events: Awaited<ReturnType<typeof load>> = [];
  async function load() {
    return prisma.event.findMany({
      where: {
        status: "PUBLISHED",
        OR: [{ endsAt: { gte: now } }, { endsAt: null, startsAt: { gte: now } }],
      },
      orderBy: [{ startsAt: "asc" }],
      take: 3,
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
      },
    });
  }
  try {
    events = await load();
  } catch {
    // The homepage must render even when the database is unreachable.
    return null;
  }
  if (events.length === 0) return null;

  return (
    <section id="events" className="scroll-mt-16 bg-slate-50 py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-6">
          <h2 className="font-display text-3xl font-medium leading-tight tracking-[-0.02em] text-ink-800 md:text-[40px]">Coming up</h2>
          <Link href="/events" className="hidden items-center gap-1.5 text-sm font-medium text-violet-600 hover:text-violet-700 sm:inline-flex">
            All events <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => (
            <EventCard key={e.id} event={e} comments={false} />
          ))}
        </div>

        <Link href="/events" className="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-violet-600 sm:hidden">
          All events <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

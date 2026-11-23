import Link from "next/link";
import { MapPin } from "lucide-react";
import { formatNaira, formatTime } from "@/lib/format";
import { EventCommentsSheet } from "@/components/events/EventCommentsSheet";

export type EventCardData = {
  id: string;
  slug: string;
  title: string;
  coverImage: string | null;
  venue: string | null;
  schoolName: string | null;
  startsAt: Date;
  featured: boolean;
  sections: { ticketTypes: { priceKobo: number; quantity: number; quantitySold: number }[] }[];
  _count?: { event_comments: number };
};

export function EventCard({ event, comments = true, priority = false }: { event: EventCardData; comments?: boolean; priority?: boolean }) {
  const tts = event.sections.flatMap((s) => s.ticketTypes);
  const minPrice = tts.length ? Math.min(...tts.map((t) => t.priceKobo)) : null;
  const soldOut = tts.length > 0 && tts.every((t) => t.quantitySold >= t.quantity);
  const start = event.startsAt;
  const month = start.toLocaleDateString("en-NG", { month: "short", timeZone: "Africa/Lagos" });
  const day = start.toLocaleDateString("en-NG", { day: "numeric", timeZone: "Africa/Lagos" });
  const weekday = start.toLocaleDateString("en-NG", { weekday: "short", timeZone: "Africa/Lagos" });

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-[border-color,box-shadow] duration-200 hover:border-slate-300 hover:shadow-float">
      <Link href={`/events/${event.slug}`} className="flex flex-1 flex-col focus-visible:ring-inset">
        <div className="relative aspect-[16/10] overflow-hidden bg-ink-800">
          {event.coverImage ? (
            <img
              src={event.coverImage}
              alt=""
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full items-end p-5">
              <p className="line-clamp-3 font-display text-2xl font-medium leading-tight text-white">{event.title}</p>
            </div>
          )}
          {event.featured && (
            <span className="absolute right-3 top-3 rounded-md bg-white px-2 py-1 text-xs font-medium text-ink-800">Featured</span>
          )}
        </div>

        <div className="flex flex-1 gap-4 p-5">
          <div className="w-11 shrink-0 text-center leading-none">
            <p className="text-xs font-medium text-violet-600">{month}</p>
            <p className="mt-1 text-2xl font-medium tabular-nums text-ink-800">{day}</p>
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className="line-clamp-2 text-base font-medium leading-snug text-ink-800 transition-colors group-hover:text-violet-600">{event.title}</h3>
            <p className="mt-1 text-sm text-slate-500">
              {weekday} · {formatTime(start)}
              {event.schoolName ? ` · ${event.schoolName}` : ""}
            </p>
            {event.venue && (
              <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-slate-500">
                <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} /> <span className="truncate">{event.venue}</span>
              </p>
            )}
            <p className="mt-auto pt-4 text-sm font-medium text-ink-800">
              {soldOut ? (
                <span className="text-red-600">Sold out</span>
              ) : minPrice === null ? (
                <span className="text-slate-500">Details inside</span>
              ) : minPrice === 0 ? (
                "Free"
              ) : (
                <>From {formatNaira(minPrice)}</>
              )}
            </p>
          </div>
        </div>
      </Link>

      {comments && (
        <div className="border-t border-slate-100">
          <EventCommentsSheet eventId={event.id} eventTitle={event.title} count={event._count?.event_comments ?? 0} />
        </div>
      )}
    </article>
  );
}

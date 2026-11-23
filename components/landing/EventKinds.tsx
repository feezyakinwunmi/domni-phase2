import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { EVENT_KINDS } from "@/lib/photos";

export function EventKinds() {
  return (
    <section className="bg-white py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 className="max-w-[20ch] font-display text-3xl font-medium leading-tight tracking-[-0.02em] text-ink-800 md:text-[40px]">
            One platform for every kind of event
          </h2>
          <p className="max-w-sm text-[15px] leading-6 text-slate-500">
            From a 50-seat workshop to a 10,000-person concert, the same tools for tickets, guests and money.
          </p>
        </div>

        <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {EVENT_KINDS.map((k, i) => (
            <li key={k.label} className={[0, 5, 6, 7].includes(i) ? "col-span-2" : ""}>
              <Link
                href="/signup"
                className="group relative block aspect-[4/3] overflow-hidden rounded-2xl bg-ink-800 sm:aspect-[5/4] lg:aspect-auto lg:h-64"
              >
                <img
                  src={k.photo}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                />
                <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(7,9,17,0.85)_0%,rgba(7,9,17,0.15)_55%,rgba(7,9,17,0)_100%)] transition-opacity duration-300 group-hover:opacity-90" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
                  <p className="text-[15px] font-medium leading-snug text-white sm:text-base">{k.label}</p>
                  <span className="flex h-8 w-8 shrink-0 translate-y-1 items-center justify-center rounded-full bg-white text-ink-800 opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

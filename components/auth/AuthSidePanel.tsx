import { LiveSalesCard } from "@/components/landing/LiveSalesCard";
import { PHOTOS } from "@/lib/photos";

export function AuthSidePanel() {
  return (
    <div className="relative isolate hidden flex-1 flex-col justify-between overflow-hidden bg-ink-900 p-12 lg:flex">
      <img src={PHOTOS.authCrowd} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(7,9,17,0.55)_0%,rgba(7,9,17,0.35)_40%,rgba(7,9,17,0.92)_100%)]" />

      <div className="flex flex-1 items-center justify-center">
        <LiveSalesCard className="w-full max-w-[380px]" />
      </div>

      <div className="mt-12 max-w-md">
        <p className="font-display text-2xl font-medium leading-snug text-white">
          Tickets, guests and payouts for every event you run
        </p>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          Concerts, conferences, weddings, award shows and worship programmes, all from one dashboard.
        </p>
      </div>
    </div>
  );
}

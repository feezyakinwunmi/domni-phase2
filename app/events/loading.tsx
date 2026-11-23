import { Navbar } from "@/components/landing/Navbar";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="bg-ink-800 px-4 pb-14 pt-28 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="h-10 w-72 max-w-full rounded-lg bg-white/10" />
          <div className="mt-8 h-12 max-w-3xl rounded-xl bg-white/10" />
        </div>
      </div>
      <div role="status" aria-label="Loading events" className="mx-auto grid max-w-7xl gap-5 px-4 py-12 sm:px-6 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <Skeleton className="aspect-[16/10] rounded-none" />
            <div className="space-y-2 p-5">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

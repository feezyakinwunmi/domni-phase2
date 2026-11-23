import { Navbar } from "@/components/landing/Navbar";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="bg-ink-800 px-4 pb-12 pt-24 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="aspect-[21/9] max-h-[360px] w-full rounded-2xl bg-white/10" />
          <div className="mt-6 h-9 w-2/3 rounded-lg bg-white/10" />
          <div className="mt-3 h-4 w-1/3 rounded bg-white/10" />
        </div>
      </div>
      <div role="status" aria-label="Loading event" className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </main>
  );
}

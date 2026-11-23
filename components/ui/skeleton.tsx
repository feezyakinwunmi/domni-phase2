import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-lg bg-slate-200/70", className)} />;
}

/** Generic page placeholder: title, a row of figures and a list. Shown instantly while a page loads. */
export function PageSkeleton({ stats = true }: { stats?: boolean }) {
  return (
    <div role="status" aria-label="Loading" className="animate-[fadein_300ms_ease-out_150ms_both]">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      {stats && (
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      )}
      <div className="mt-8 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 rounded-xl" />
        ))}
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}

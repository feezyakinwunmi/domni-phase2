import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    // On phones the title block and the action buttons stack; from md up they sit side by side.
    // min-w-0 + break-words let a long event or campaign title wrap instead of pushing the page wider.
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h1 className="break-words font-display text-2xl font-medium tracking-[-0.01em] text-ink-800 md:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-slate-500">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "default" | "warning";
}) {
  return (
    // Stat tiles sit two to a row on phones, so they use tighter padding and a slightly smaller
    // number there, then grow back to the full desktop size from the sm breakpoint.
    // min-w-0 + break-words stop a long label or amount from stretching the grid column.
    <div
      className={cn(
        "min-w-0 rounded-2xl border bg-white p-4 sm:p-5",
        tone === "warning" ? "border-amber-200" : "border-slate-200",
      )}
    >
      <p className="break-words text-[13px] leading-snug text-slate-500 sm:text-sm">{label}</p>

      <p className="mt-2 break-words font-display text-2xl font-medium leading-none tabular-nums text-ink-800 sm:text-[28px]">
        {value}
      </p>

      {hint && <p className="mt-2 break-words text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Card({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    // min-w-0 matters when a Card sits inside a grid or flex row: without it a wide table inside
    // the card (which scrolls sideways on its own) would force the whole page wider than the phone.
    <section className={cn("min-w-0 rounded-2xl border border-slate-200 bg-white", className)}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-4 sm:px-5">
          <h2 className="text-[15px] font-medium text-ink-800">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const BADGE_TONES: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
  violet: "bg-violet-50 text-violet-700",
  slate: "bg-slate-100 text-slate-600",
  blue: "bg-sky-50 text-sky-700",
};

export function Badge({ tone = "slate", children }: { tone?: keyof typeof BADGE_TONES; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium", BADGE_TONES[tone])}>{children}</span>;
}

export const STATUS_TONE: Record<string, keyof typeof BADGE_TONES> = {
  SUCCESSFUL: "green",
  PENDING: "amber",
  FAILED: "red",
  REVERSED: "slate",
  PUBLISHED: "green",
  DRAFT: "amber",
  CANCELLED: "red",
  ENDED: "slate",
  VALID: "blue",
  CHECKED_IN: "green",
  PRO: "violet",
  FREE: "slate",
  ADMIN: "red",
  ORGANIZER: "violet",
  ATTENDEE: "slate",
};

export function Table({ head, children, empty }: { head: React.ReactNode[]; children: React.ReactNode; empty?: string }) {
  const hasRows = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    // Tables scroll sideways inside their card on small screens instead of breaking the layout.
    // overscroll-x-contain keeps a sideways swipe from also swiping the browser back a page.
    <div className="overflow-x-auto overscroll-x-contain">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-left text-xs text-slate-400">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-4 py-3 font-medium sm:px-5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
      {!hasRows && <p className="px-5 py-12 text-center text-sm text-slate-400">{empty ?? "Nothing here yet."}</p>}
    </div>
  );
}

export function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cn("whitespace-nowrap px-4 py-3 text-slate-600 sm:px-5", className)}>{children}</td>;
}

/** Plain GET form: filters live in the URL, so views are shareable and server-rendered. */
export function FilterBar({
  q,
  placeholder,
  selects = [],
}: {
  q?: string;
  placeholder: string;
  selects?: { name: string; value?: string; options: { value: string; label: string }[] }[];
}) {
  return (
    <form className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4" role="search">
      {/* The search box takes a full row on phones (basis-full) and shares the row from sm up. */}
      <div className="relative min-w-0 flex-1 basis-full sm:min-w-[220px] sm:basis-auto">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          name="q"
          defaultValue={q}
          placeholder={placeholder}
          className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-violet-400"
        />
      </div>
      {selects.map((s) => (
        <select
          key={s.name}
          name={s.name}
          defaultValue={s.value ?? ""}
          className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm sm:flex-none"
        >
          {s.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ))}
      <button className="h-10 rounded-xl bg-ink-800 px-4 text-sm font-medium text-white hover:bg-ink-700">Apply</button>
    </form>
  );
}

export function Pagination({
  page,
  total,
  pageSize,
  basePath,
  params,
}: {
  page: number;
  total: number;
  pageSize: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  };

  return (
    // flex-wrap lets the result count and the Prev / Next buttons stack on very narrow screens.
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500 sm:px-5">
      <span>
        {total.toLocaleString()} result{total === 1 ? "" : "s"} · page {page} of {pages}
      </span>
      <div className="flex gap-2">
        <Link
          href={href(page - 1)}
          aria-disabled={page <= 1}
          className={cn("flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50", page <= 1 && "pointer-events-none opacity-40")}
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </Link>
        <Link
          href={href(page + 1)}
          aria-disabled={page >= pages}
          className={cn("flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50", page >= pages && "pointer-events-none opacity-40")}
        >
          Next <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

import { ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";

// A believable organizer view: what a DOMNINE event looks like the week before doors open.
const TYPES = [
  { name: "Regular", sold: 412, total: 500, price: "₦10,000" },
  { name: "VIP", sold: 86, total: 120, price: "₦35,000" },
  { name: "Table for 6", sold: 14, total: 20, price: "₦300,000" },
];
// Daily revenue over the last 14 days, in thousands of naira.
const DAYS = [120, 180, 150, 240, 210, 320, 290, 410, 380, 520, 470, 640, 610, 780];

function Spark() {
  const w = 280;
  const h = 64;
  const max = Math.max(...DAYS);
  const step = w / (DAYS.length - 1);
  const pts = DAYS.map((v, i) => [i * step, h - (v / max) * (h - 6) - 3] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${w} ${h} L0 ${h} Z`;
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-16 w-full" preserveAspectRatio="none" aria-hidden>
      <path d={area} fill="#6352DE" fillOpacity="0.12" />
      <path d={line} fill="none" stroke="#8B7DEB" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="3.5" fill="#fff" stroke="#8B7DEB" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function LiveSalesCard({ className }: { className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <div className="rounded-2xl border border-white/10 bg-ink-800/90 p-5 text-white shadow-[0_24px_60px_-12px_rgba(0,0,0,0.6)] backdrop-blur-md sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">Afrobeats Live: Lagos</p>
            <p className="mt-0.5 text-xs text-slate-400">Sat 20 Dec · Eko Convention Centre</p>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-md bg-pulse/10 px-2 py-1 text-xs text-pulse">
            <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-pulse" />
            On sale
          </span>
        </div>

        <div className="mt-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs text-slate-400">Revenue</p>
            <p className="mt-1 font-display text-[32px] font-medium leading-none tabular-nums">₦11,330,000</p>
          </div>
          <p className="pb-1 text-xs tabular-nums text-pulse">+22% this week</p>
        </div>

        <div className="mt-4">
          <Spark />
        </div>

        <ul className="mt-4 space-y-3 border-t border-white/10 pt-4">
          {TYPES.map((t) => (
            <li key={t.name}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-slate-200">{t.name}</span>
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  {t.sold}/{t.total}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                <div className="h-full rounded-full bg-violet-400" style={{ width: `${(t.sold / t.total) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="absolute -bottom-9 -left-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-ink-800 shadow-float sm:-left-10">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
          <ScanLine className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-medium">Checked in</p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500">DMN-7F3K21 · VIP</p>
        </div>
      </div>
    </div>
  );
}

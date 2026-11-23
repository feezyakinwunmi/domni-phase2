import Link from "next/link";
import { ArrowRight } from "lucide-react";

// Example leaderboard, drawn the way a campaign page shows it.
const nominees = [
  { name: "Chidinma Okafor", dept: "Lagos", votes: 4820 },
  { name: "Tobi Adeyemi", dept: "Ibadan", votes: 3010 },
  { name: "Blessing Eze", dept: "Enugu", votes: 2140 },
  { name: "Ibrahim Musa", dept: "Abuja", votes: 1395 },
];

export function VotingShowcase() {
  const top = nominees[0].votes;
  const total = nominees.reduce((n, x) => n + x.votes, 0);

  return (
    <section id="voting" className="scroll-mt-16 bg-ink-800 py-20 text-white md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
        <div>
          <h2 className="max-w-[18ch] font-display text-3xl font-medium leading-tight tracking-[-0.02em] md:text-[40px]">
            Award shows and pageants where every vote is paid and counted
          </h2>
          <p className="mt-5 max-w-[30rem] text-[17px] leading-7 text-slate-300">
            Set a price per vote or keep it free with one vote per email. Voters pay with Paystack and the
            leaderboard updates once the payment clears.
          </p>
          <Link
            href="/signup"
            className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-white underline-offset-4 hover:underline"
          >
            Start a voting campaign <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-ink-700 p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-4">
            <p className="font-medium">Best New Artiste</p>
            <p className="shrink-0 font-mono text-xs text-slate-400">₦100 per vote</p>
          </div>

          <ol className="mt-2">
            {nominees.map((n, i) => (
              <li key={n.name} className="-mx-2 rounded-lg px-2 py-3.5 transition-colors hover:bg-white/[0.04]">
                <div className="flex items-center gap-3">
                  <span className="w-5 font-mono text-xs text-slate-500">{i + 1}</span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-medium text-white">
                    {n.name
                      .split(" ")
                      .map((p) => p[0])
                      .join("")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{n.name}</p>
                    <p className="truncate text-xs text-slate-400">{n.dept}</p>
                  </div>
                  <span className="font-mono text-sm tabular-nums text-slate-200">{n.votes.toLocaleString("en-NG")}</span>
                </div>
                <div className="ml-8 mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={i === 0 ? "h-full rounded-full bg-violet-400" : "h-full rounded-full bg-white/25"}
                    style={{ width: `${Math.round((n.votes / top) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>

          <p className="mt-2 border-t border-white/10 pt-4 font-mono text-xs text-slate-400">
            {total.toLocaleString("en-NG")} votes · closes Friday 11:59 PM
          </p>
        </div>
      </div>
    </section>
  );
}

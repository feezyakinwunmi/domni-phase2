import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";

/* ==========================================================================
 * Shared frame for every /alerts page: the site's navbar, a dark header
 * band with a slow glowing backdrop (pure CSS, no JavaScript), and the
 * page's content in a card that overlaps the band.
 * ========================================================================== */

export function AlertsShell({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />

      <section className="relative overflow-hidden bg-ink-800 px-4 pb-28 pt-28 text-white sm:px-6 md:pt-32">
        {/* Two soft glows drifting slowly behind the heading. */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-10 h-72 w-72 animate-[alertsGlow_14s_ease-in-out_infinite] rounded-full bg-violet-600/40 blur-3xl" />
          <div className="absolute -right-16 bottom-0 h-80 w-80 animate-[alertsGlow_18s_ease-in-out_infinite_reverse] rounded-full bg-fuchsia-500/25 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">{eyebrow}</p>
          <h1 className="mt-3 font-display text-3xl font-medium leading-tight tracking-[-0.02em] md:text-[44px]">{title}</h1>
          {intro && <p className="mx-auto mt-4 max-w-lg text-[15px] leading-6 text-white/70">{intro}</p>}
        </div>
      </section>

      <div className="relative mx-auto -mt-20 max-w-2xl px-4 pb-20 sm:px-6">{children}</div>

      <Footer />

      {/* Keyframes for the glows above. Kept here so the page needs no global CSS change. */}
      <style>{`
        @keyframes alertsGlow {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50%      { transform: translate(40px, -20px) scale(1.12); }
        }
        @media (prefers-reduced-motion: reduce) {
          [class*="animate-[alertsGlow"] { animation: none !important; }
        }
      `}</style>
    </main>
  );
}

/** A simple message card for the confirm / unsubscribe / bad-link pages. */
export function AlertsMessage({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-soft">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">{icon}</span>
      <h2 className="mt-4 font-display text-2xl font-medium text-ink-800">{title}</h2>
      <div className="mt-3 max-w-md text-[15px] leading-6 text-slate-500">{children}</div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Download, Loader2 } from "lucide-react";
import TicketRenderer, { LANDSCAPE_TEMPLATES } from "./TicketRenderer";
import { nodeToPng, triggerDownload } from "./DownloadableTicket";
import type { TicketCustomization, TicketRenderData } from "./types";
import { Backdrop, FloatingWords, OutlineMarquee, type StageEffect } from "@/components/stage/Stage";
import { cn } from "@/lib/utils";

export interface ShowcaseTicket {
  id: string;
  status: string;
  templateKey: string | null;
  customization: TicketCustomization | null;
  data: TicketRenderData;
  filename: string;
}

const FALLBACK_ACCENT = "#8b7cf6";
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Relative luminance 0–1; used to keep shapes visible on the dark stage. */
function luminance(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function stageAccent(c: TicketCustomization | null) {
  for (const color of [c?.accentColor, c?.secondaryColor]) {
    if (color && luminance(color) > 0.12) return color;
  }
  return FALLBACK_ACCENT;
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40) || "ticket";
}

// ---------------------------------------------------------------------------
// Deck
// ---------------------------------------------------------------------------

/** Where each card sits, by distance from the front. */
function cardPose(pos: number, single: boolean): CSSProperties {
  if (pos === 0) return { transform: "none", opacity: 1 };
  if (single) return {};
  const poses = [
    { transform: "translate(-7%, 14px) rotate(-6deg) scale(0.95)", opacity: 1 },
    { transform: "translate(7%, 26px) rotate(5deg) scale(0.9)", opacity: 0.95 },
  ];
  return poses[pos - 1] ?? { transform: "translate(0, 34px) rotate(0deg) scale(0.86)", opacity: 0 };
}

function TiltCard({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  function onMove(e: React.PointerEvent) {
    if (!enabled || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(1200px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
  }
  function reset() {
    if (ref.current) ref.current.style.transform = "";
  }

  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={reset} className="transition-transform duration-300 ease-out will-change-transform">
      {children}
    </div>
  );
}

export function TicketShowcase({
  tickets,
  eventTitle,
  eventMeta,
  actions,
}: {
  tickets: ShowcaseTicket[];
  eventTitle: string;
  eventMeta: string;
  actions: ReactNode;
}) {
  const first = tickets[0];
  const custom = first.customization;
  const effect: StageEffect = custom?.stageEffect ?? "float";
  const message = custom?.stageMessage?.trim() || "You're in";
  const accent = stageAccent(custom);
  const natural = LANDSCAPE_TEMPLATES.has(first.templateKey ?? "") ? 560 : 340;
  const single = tickets.length === 1;

  const [active, setActive] = useState(0);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const touchX = useRef<number | null>(null);

  // Fit the ticket to the space available; never upscale past its real size.
  useIsoLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      // Leave room for the slanted cards peeking out at the sides.
      const room = box.clientWidth - (single ? 28 : 56);
      setScale(Math.min(1, Math.max(0.4, room / natural)));
      setHeight(Math.max(0, ...cardRefs.current.map((n) => n?.offsetHeight ?? 0)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    cardRefs.current.forEach((n) => n && ro.observe(n));
    return () => ro.disconnect();
  }, [natural, single, tickets.length]);

  const go = useCallback(
    (dir: 1 | -1) => setActive((a) => (a + dir + tickets.length) % tickets.length),
    [tickets.length]
  );

  useEffect(() => {
    if (single) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, single]);

  async function download() {
    const node = cardRefs.current[active];
    if (!node) return;
    setBusy(true);
    setError(null);
    try {
      triggerDownload(await nodeToPng(node), `${slug(tickets[active].filename)}.png`);
    } catch {
      setError("Couldn't create the image. Try Print / Save as PDF instead.");
    } finally {
      setBusy(false);
    }
  }

  const w = natural * scale;
  const h = height * scale;
  const current = tickets[active];

  return (
    <section className="relative isolate overflow-hidden bg-[#0d0c15] text-white">
      {/* Soft light where the tickets sit */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[64%] -z-10 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 blur-[110px] lg:left-[72%] lg:top-1/2"
        style={{ background: accent }}
      />
      <Backdrop effect={effect} accent={accent} />

      {/* Event name drifting across the back in huge outline letters */}
      <OutlineMarquee text={eventTitle} still={effect === "still"} className="bottom-6" />

      <div className="relative mx-auto grid min-h-[100svh] max-w-6xl content-center gap-10 px-5 pb-20 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)] lg:items-center lg:gap-14 lg:py-16">
        {/* Left: the words */}
        <div className="text-center lg:text-left">
          <p className="text-sm text-white/60">{eventMeta}</p>
          <h1 className="mt-4 font-display text-[clamp(2.75rem,9vw,5.5rem)] font-semibold leading-[0.95] tracking-tight">
            <FloatingWords text={message} accent={accent} />
          </h1>
          <p className="mx-auto mt-5 max-w-md text-lg leading-snug text-white/85 lg:mx-0">{eventTitle}</p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/50 lg:mx-0">
            {single ? "Your ticket" : `Your ${tickets.length} tickets`} — show the QR code at the entrance. Download or save
            this page as a PDF; it&apos;s your proof of entry.
          </p>
          <div className="mx-auto mt-8 hidden max-w-md lg:mx-0 lg:block">{actions}</div>
        </div>

        {/* Right: the deck */}
        <div className="flex flex-col items-center">
          <div
            ref={boxRef}
            className="stage-deal relative w-full max-w-[600px]"
            style={{ height: h ? h + (single ? 24 : 44) : undefined, minHeight: h ? undefined : 360 }}
            onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (single || touchX.current === null) return;
              const dx = e.changedTouches[0].clientX - touchX.current;
              if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
              touchX.current = null;
            }}
          >
            {single && h > 0 && (
              // A slanted backing card for depth behind a single ticket.
              <div
                aria-hidden
                className="absolute left-1/2 top-0 rounded-[24px] border border-white/10"
                style={{
                  width: w,
                  height: h,
                  marginLeft: -w / 2,
                  transform: "translate(5%, 14px) rotate(6deg)",
                  background: `color-mix(in srgb, ${accent} 30%, #16141f)`,
                }}
              />
            )}

            {tickets.map((t, i) => {
              const pos = (i - active + tickets.length) % tickets.length;
              return (
                <div
                  key={t.id}
                  className={cn(
                    "absolute left-1/2 top-0 origin-bottom transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    pos !== 0 && "cursor-pointer"
                  )}
                  style={{ width: w, marginLeft: -w / 2, zIndex: tickets.length - pos, ...cardPose(pos, single) }}
                  onClick={() => pos !== 0 && setActive(i)}
                  aria-hidden={pos !== 0}
                >
                  <TiltCard enabled={pos === 0}>
                    <div style={{ width: natural, transform: `scale(${scale})`, transformOrigin: "top left", height: h || undefined }}>
                      <div ref={(n) => void (cardRefs.current[i] = n)} data-ticket-index={i} className="inline-block">
                        <TicketRenderer templateKey={t.templateKey} customization={t.customization} data={t.data} />
                      </div>
                    </div>
                  </TiltCard>
                </div>
              );
            })}
          </div>

          {current.status !== "VALID" && (
            <p className="mt-6 rounded-md bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-300">
              {current.status === "CHECKED_IN" ? "Already checked in" : `This ticket is ${current.status.toLowerCase()}`}
            </p>
          )}

          <div className="mt-6 flex w-full max-w-sm items-center justify-between gap-3">
            {!single ? (
              <button
                type="button"
                onClick={() => go(-1)}
                className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white/80 transition-colors hover:bg-white/10"
                aria-label="Previous ticket"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : (
              <span className="w-11" />
            )}

            <button
              type="button"
              onClick={download}
              disabled={busy}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-ink-800 transition-colors hover:bg-white/90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {busy ? "Preparing…" : single ? "Download ticket" : `Download ticket ${active + 1}`}
            </button>

            {!single ? (
              <button
                type="button"
                onClick={() => go(1)}
                className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white/80 transition-colors hover:bg-white/10"
                aria-label="Next ticket"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            ) : (
              <span className="w-11" />
            )}
          </div>

          {!single && (
            <div className="mt-4 flex items-center gap-2" role="tablist" aria-label="Tickets">
              {tickets.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={i === active}
                  aria-label={`Ticket ${i + 1}`}
                  onClick={() => setActive(i)}
                  className="grid h-6 place-items-center px-0.5"
                >
                  <span
                    className="block h-1.5 rounded-full transition-all duration-300"
                    style={{ width: i === active ? 22 : 6, background: i === active ? accent : "rgba(255,255,255,0.3)" }}
                  />
                </button>
              ))}
            </div>
          )}
          {error && <p className="mt-3 text-center text-xs text-red-300">{error}</p>}

          <div className="mt-8 w-full max-w-md lg:hidden">{actions}</div>
        </div>
      </div>
    </section>
  );
}

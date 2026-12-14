import type { CSSProperties } from "react";

/** Animated backdrop for dark "stage" sections (event hero, ticket page). */
export type StageEffect = "float" | "confetti" | "orbit" | "still";

// ---------------------------------------------------------------------------
// Backdrops. Positions are fixed numbers so server and client render the same.
// ---------------------------------------------------------------------------

type Shape = "ring" | "plus" | "stub" | "dot" | "spark";

const FLOATERS: { x: number; y: number; size: number; shape: Shape; dur: number; delay: number }[] = [
  { x: 6, y: 14, size: 26, shape: "ring", dur: 11, delay: 0 },
  { x: 18, y: 72, size: 18, shape: "plus", dur: 9, delay: -3 },
  { x: 32, y: 30, size: 10, shape: "dot", dur: 7, delay: -1 },
  { x: 42, y: 86, size: 34, shape: "stub", dur: 13, delay: -6 },
  { x: 52, y: 10, size: 16, shape: "spark", dur: 8, delay: -2 },
  { x: 60, y: 58, size: 12, shape: "dot", dur: 10, delay: -5 },
  { x: 70, y: 22, size: 30, shape: "stub", dur: 14, delay: -8 },
  { x: 80, y: 80, size: 22, shape: "ring", dur: 12, delay: -4 },
  { x: 90, y: 40, size: 16, shape: "plus", dur: 9, delay: -7 },
  { x: 95, y: 8, size: 12, shape: "spark", dur: 7, delay: -2 },
  { x: 12, y: 44, size: 14, shape: "spark", dur: 10, delay: -9 },
  { x: 26, y: 6, size: 20, shape: "stub", dur: 15, delay: -11 },
  { x: 74, y: 94, size: 10, shape: "dot", dur: 8, delay: -3 },
  { x: 48, y: 50, size: 18, shape: "ring", dur: 16, delay: -12 },
];

function ShapeSvg({ shape, size, color }: { shape: Shape; size: number; color: string }) {
  switch (shape) {
    case "ring":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2.5" />
        </svg>
      );
    case "plus":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <path d="M12 3v18M3 12h18" stroke={color} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "dot":
      return <span className="block rounded-full" style={{ width: size, height: size, background: color }} />;
    case "spark":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24">
          <path d="M12 0c1 7 5 11 12 12-7 1-11 5-12 12-1-7-5-11-12-12 7-1 11-5 12-12z" fill={color} />
        </svg>
      );
    case "stub":
      // A tiny ticket with notched sides.
      return (
        <svg width={size * 1.6} height={size} viewBox="0 0 40 24" fill="none">
          <path
            d="M3 2h34a1 1 0 0 1 1 1v5a4 4 0 0 0 0 8v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-5a4 4 0 0 0 0-8V3a1 1 0 0 1 1-1z"
            stroke={color}
            strokeWidth="2"
          />
          <path d="M27 4v16" stroke={color} strokeWidth="1.5" strokeDasharray="2 2.5" />
        </svg>
      );
  }
}

const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 37) % 100,
  w: 6 + ((i * 7) % 6),
  h: 10 + ((i * 5) % 8),
  dur: 7 + ((i * 3) % 7),
  delay: -((i * 1.7) % 12),
  round: i % 4 === 0,
}));

export function Backdrop({ effect, accent }: { effect: StageEffect; accent: string }) {
  if (effect === "still") return null;

  if (effect === "confetti") {
    const colors = [accent, "#ffffff", "#fbbf24", "#f472b6"];
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {CONFETTI.map((c, i) => (
          <span
            key={i}
            className="absolute -top-8 block"
            style={{
              left: `${c.x}%`,
              width: c.w,
              height: c.round ? c.w : c.h,
              borderRadius: c.round ? 999 : 2,
              background: colors[i % colors.length],
              opacity: 0.75,
              animation: `stage-fall ${c.dur}s linear ${c.delay}s infinite`,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === "orbit") {
    const rings = [
      { size: 340, dur: 26, dot: 10 },
      { size: 520, dur: 40, dot: 7 },
      { size: 720, dur: 60, dot: 12 },
    ];
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-[62%] lg:left-[72%] lg:top-1/2">
          {rings.map((r, i) => (
            <div
              key={i}
              className="absolute rounded-full border"
              style={{
                width: r.size,
                height: r.size,
                left: -r.size / 2,
                top: -r.size / 2,
                borderColor: "rgba(255,255,255,0.07)",
                animation: `stage-spin ${r.dur}s linear infinite${i % 2 ? " reverse" : ""}`,
              }}
            >
              <span
                className="absolute left-1/2 block rounded-full"
                style={{ width: r.dot, height: r.dot, top: -r.dot / 2, marginLeft: -r.dot / 2, background: i === 1 ? "#fff" : accent, boxShadow: `0 0 18px ${accent}` }}
              />
              <span
                className="absolute bottom-0 left-[15%] block rounded-full"
                style={{ width: r.dot / 2, height: r.dot / 2, background: accent, opacity: 0.6 }}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {FLOATERS.map((f, i) => (
        <span
          key={i}
          className="absolute"
          style={{
            left: `${f.x}%`,
            top: `${f.y}%`,
            opacity: i % 3 === 0 ? 0.55 : 0.3,
            animation: `stage-drift ${f.dur}s ease-in-out ${f.delay}s infinite`,
          }}
        >
          <ShapeSvg shape={f.shape} size={f.size} color={i % 4 === 1 ? "#ffffff" : accent} />
        </span>
      ))}
    </div>
  );
}


/** Words rise in one by one, then keep drifting. The last word takes the accent. */
export function FloatingWords({ text, accent, delay = 0 }: { text: string; accent?: string; delay?: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((word, i) => (
        <span
          key={i}
          className="stage-word mr-[0.22em] last:mr-0"
          style={{
            animationDelay: `${delay + i * 0.12}s, ${delay + 0.9 + i * 0.7}s`,
            color: accent && words.length > 1 && i === words.length - 1 ? accent : undefined,
          }}
        >
          {word}
        </span>
      ))}
    </>
  );
}

/** The text drifting across the back of the stage in huge outline letters. */
export function OutlineMarquee({ text, still, className = "" }: { text: string; still?: boolean; className?: string }) {
  const style: CSSProperties | undefined = still ? undefined : { animation: "stage-marquee 60s linear infinite" };
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 -z-10 overflow-hidden whitespace-nowrap ${className}`}>
      <div className="stage-outline inline-flex font-display text-[22vw] font-semibold leading-none lg:text-[13vw]" style={style}>
        {[0, 1].map((k) => (
          <span key={k} className="pr-[6vw]">
            {text} · {text} ·
          </span>
        ))}
      </div>
    </div>
  );
}

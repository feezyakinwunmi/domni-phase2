"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * A thin bar at the top of the screen that appears the moment an internal
 * link is tapped and disappears when the new page renders. Without it a slow
 * server render looks like the tap did nothing.
 */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [active, setActive] = useState(false);

  // New route rendered: hide.
  useEffect(() => {
    setActive(false);
  }, [pathname, search]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      // Same page (or just a #hash jump): nothing to load.
      if (url.pathname === location.pathname && url.search === location.search) return;
      setActive(true);
    }
    function onStart() {
      setActive(true);
    }
    document.addEventListener("click", onClick, true);
    window.addEventListener("domnine:navstart", onStart);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("domnine:navstart", onStart);
    };
  }, []);

  // Safety net: never leave the bar stuck (e.g. navigation cancelled).
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setActive(false), 12000);
    return () => clearTimeout(t);
  }, [active]);

  return (
    <div
      aria-hidden
      className={`pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden transition-opacity duration-200 ${
 active ? "opacity-100" : "opacity-0"
 }`}
    >
      <div className="h-full w-2/5 animate-progress bg-violet-500" />
    </div>
  );
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}

/** Call before router.push() so programmatic navigation shows the bar too. */
export function startNavProgress() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("domnine:navstart"));
}

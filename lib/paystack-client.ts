"use client";

const SRC = "https://js.paystack.co/v1/inline.js";
let loading: Promise<boolean> | null = null;

/**
 * Makes sure Paystack's popup script is ready, loading it on demand.
 * Resolves false if it can't load (offline, blocked by an ad blocker…).
 * Replaces the old "payment window is still loading, try again" dead end.
 */
export function ensurePaystack(timeoutMs = 15000): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.PaystackPop) return Promise.resolve(true);
  if (loading) return loading;

  loading = new Promise<boolean>((resolve) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    const done = (ok: boolean) => {
      clearTimeout(timer);
      if (!ok) loading = null; // allow a retry
      resolve(ok && !!window.PaystackPop);
    };
    const timer = setTimeout(() => done(!!window.PaystackPop), timeoutMs);
    script.addEventListener("load", () => done(true), { once: true });
    script.addEventListener("error", () => done(false), { once: true });
    // Script may already have loaded before we attached listeners.
    if (window.PaystackPop) done(true);
  });
  return loading;
}

export const PAYSTACK_UNAVAILABLE =
  "We couldn't open the payment window. Check your connection, turn off any ad blocker for this site, and try again.";

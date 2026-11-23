"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { UserRoundX } from "lucide-react";
import { currentUserId } from "@/lib/actions/session";

const AccountContext = createContext<string | null>(null);

/** The account this page was rendered for. Create actions send it so the server can refuse a mismatch. */
export function useRenderedUserId() {
  return useContext(AccountContext);
}

/**
 * Login cookies are shared by every tab. If someone logs into a different
 * account in another tab, this tab would keep showing the old account while
 * saving to the new one. When the tab regains focus we ask the server who is
 * logged in and block the page if it changed.
 */
export function AccountGuard({ userId, children }: { userId: string; children: React.ReactNode }) {
  const [state, setState] = useState<"ok" | "switched" | "signed-out">("ok");

  const check = useCallback(async () => {
    try {
      const now = await currentUserId();
      if (now === null) setState("signed-out");
      else if (now !== userId) setState("switched");
    } catch {
      // Offline: nothing to compare, keep the page usable.
    }
  }, [userId]);

  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && void check();
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);

  return (
    <AccountContext.Provider value={userId}>
      {children}
      {state !== "ok" && (
        <div role="alertdialog" aria-modal="true" className="fixed inset-0 z-[1000] flex items-center justify-center bg-ink-900/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-float">
            <UserRoundX className="mx-auto h-8 w-8 text-violet-500" strokeWidth={1.5} />
            <h2 className="mt-4 text-lg font-medium text-ink-800">
              {state === "switched" ? "You switched accounts" : "You've been logged out"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {state === "switched"
                ? "A different account was logged in from another tab. Reload to continue with that account, so nothing is saved to the wrong one."
                : "Your session ended, possibly from another tab. Log in again to continue."}
            </p>
            <button
              type="button"
              onClick={() => (state === "switched" ? window.location.assign("/dashboard") : window.location.assign("/login"))}
              className="mt-6 h-11 w-full rounded-[10px] bg-violet-500 text-sm font-medium text-white hover:bg-violet-600"
            >
              {state === "switched" ? "Reload dashboard" : "Log in"}
            </button>
          </div>
        </div>
      )}
    </AccountContext.Provider>
  );
}

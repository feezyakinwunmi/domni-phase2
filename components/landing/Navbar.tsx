"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { label: "Events", href: "/events" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Voting", href: "/#voting" },
  { label: "Pricing", href: "/#pricing" },
];

/**
 * `tone="dark"` sits over the navy hero (home, events); it turns white once
 * the page scrolls. `tone="light"` is for pages that start on white.
 */
export function Navbar({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the menu on navigation and lock page scroll while it's open.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const solid = scrolled || open || tone === "light";

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-200",
        solid ? "border-b border-slate-200/80 bg-white/95 backdrop-blur" : "border-b border-transparent bg-transparent"
      )}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Logo tone={solid ? "dark" : "light"} />

        <div className="hidden items-center gap-1 md:flex">
          {links.map((link) => {
            const active = link.href === pathname;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm transition-colors",
                  solid ? "hover:bg-slate-100" : "hover:bg-white/10",
                  solid
                    ? active
                      ? "text-ink-800"
                      : "text-slate-500 hover:text-ink-800"
                    : active
                      ? "text-white"
                      : "text-white/70 hover:text-white"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <Link
            href="/login"
            className={cn("rounded-lg px-3 py-2 text-sm transition-colors", solid ? "text-slate-600 hover:text-ink-800" : "text-white/80 hover:text-white")}
          >
            Log in
          </Link>
          <Link href="/signup" data-press className={cn(buttonVariants({ size: "sm", variant: solid ? "primary" : "light" }))}>
            Create an event
          </Link>
        </div>

        <button
          type="button"
          className={cn(
            "-mr-2 flex h-11 w-11 items-center justify-center rounded-lg md:hidden",
            solid ? "text-ink-800 hover:bg-slate-100" : "text-white hover:bg-white/10"
          )}
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-slate-100 bg-white md:hidden">
          <div className="flex flex-col px-4 py-4">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex h-12 items-center rounded-lg px-3 text-[15px] text-ink-800 active:bg-slate-100"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4">
              <Link href="/signup" data-press className={cn(buttonVariants({ size: "lg" }), "w-full")}>
                Create an event
              </Link>
              <Link href="/login" data-press className={cn(buttonVariants({ size: "lg", variant: "secondary" }), "w-full")}>
                Log in
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

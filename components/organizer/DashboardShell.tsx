"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarPlus,
  Crown,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  Loader2,
  Ticket,
  Vote,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { AccountGuard } from "@/components/auth/AccountGuard";
import { signOut } from "@/app/(auth)/actions";
import { cn } from "@/lib/utils";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  plan: string;
  isAdmin: boolean;
}

const GROUPS = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
      { href: "/organizer/events/new", label: "Create event", icon: CalendarPlus },
      { href: "/organizer/voting", label: "Voting", icon: Vote },
    ],
  },
  {
    label: "Explore",
    items: [{ href: "/events", label: "Browse events", icon: Ticket }],
  },
  {
    label: "Account",
    items: [{ href: "/organizer/settings", label: "Settings", icon: Settings }],
  },
];

export function DashboardShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // Close the drawer on navigation, on Escape, and lock the page behind it.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile top bar */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <Logo href="/dashboard" />
        <button onClick={() => setOpen(true)} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-slate-100" aria-label="Open menu" aria-expanded={open}>
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open && <div className="fixed inset-0 z-40 bg-ink-900/40 lg:hidden" onClick={() => setOpen(false)} />}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-slate-200 bg-white transition-transform duration-300 ease-out lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Logo href="/dashboard" />
          <button onClick={() => setOpen(false)} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-slate-100 lg:hidden" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4">
          <Link
            href="/organizer/events/new"
            onClick={() => setOpen(false)}
            data-press
            className="flex h-10 items-center justify-center gap-2 rounded-[10px] bg-violet-500 text-sm font-medium text-white transition-colors hover:bg-violet-600"
          >
            <Plus className="h-4 w-4" /> New event
          </Link>
        </div>

        <nav className="mt-6 flex-1 space-y-6 overflow-y-auto px-3">
          {GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-2 px-3 text-xs text-slate-400">{group.label}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.href, "exact" in item ? item.exact : false);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors",
                        active ? "bg-slate-100 font-medium text-ink-800" : "text-slate-600 hover:bg-slate-50 hover:text-ink-800"
                      )}
                    >
                      <item.icon strokeWidth={1.75} className={cn("h-[18px] w-[18px]", active ? "text-violet-600" : "text-slate-400 group-hover:text-slate-600")} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {user.isAdmin && (
            <div>
              <p className="mb-2 px-3 text-xs text-slate-400">Platform</p>
              <Link
                href="/admin"
                className="flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-ink-800"
              >
                <ShieldCheck strokeWidth={1.75} className="h-[18px] w-[18px] text-slate-400" />
                Admin panel
              </Link>
            </div>
          )}
        </nav>

        {user.plan !== "PRO" && (
          <Link
            href="/organizer/settings#plan"
            onClick={() => setOpen(false)}
            className="mx-3 mb-3 rounded-xl border border-slate-200 p-4 transition-colors hover:bg-slate-50"
          >
            <p className="flex items-center gap-2 text-sm font-medium text-ink-800">
              <Crown className="h-4 w-4 text-violet-500" strokeWidth={1.75} /> Upgrade to Pro
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">All ticket designs, your branding, no limits</p>
          </Link>
        )}

        <div className="border-t border-slate-100 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-700">
              {initials || "?"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink-800">
                <span className="truncate">{user.name}</span>
                {user.plan === "PRO" && <span className="shrink-0 text-xs font-normal text-slate-400">Pro</span>}
              </p>
              <p className="truncate text-xs text-slate-400">{user.email}</p>
            </div>
            <form action={signOut}>
              <SignOutButton />
            </form>
          </div>
        </div>
      </aside>

      <main className="px-4 pb-16 pt-20 sm:px-6 lg:ml-[260px] lg:px-10 lg:pt-10">
        <div className="mx-auto max-w-6xl">
          <AccountGuard userId={user.id}>{children}</AccountGuard>
        </div>
      </main>
    </div>
  );
}

function SignOutButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-ink-800"
      aria-label="Log out"
      title="Log out"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
    </button>
  );
}

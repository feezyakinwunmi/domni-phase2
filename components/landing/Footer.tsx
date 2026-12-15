import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

const columns = [
  {
    title: "Attend",
    links: [
      { label: "Browse events", href: "/events" },
      { label: "Find my tickets", href: "/login" },
      { label: "Event alerts", href: "/alerts" },
    ],
  },
  {
    title: "Organize",
    links: [
      { label: "Create an event", href: "/signup" },
      { label: "How it works", href: "/#how-it-works" },
      { label: "Voting", href: "/#voting" },
      { label: "Pricing", href: "/#pricing" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Log in", href: "/login" },
      { label: "Sign up", href: "/signup" },
      { label: "Dashboard", href: "/dashboard" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="bg-ink-800 text-slate-400">
      <div className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="grid gap-10 border-b border-white/10 pb-12 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <Logo tone="light" />
            <p className="mt-4 max-w-xs text-sm leading-6">
              Tickets, registration, voting and sponsorship for concerts, conferences, weddings, award shows and every event in between.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <p className="text-sm font-medium text-white">{col.title}</p>
              <ul className="mt-4 space-y-1">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="inline-block py-1.5 text-sm transition-colors hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2 py-8 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} DOMN9</p>
          <a href="https://domnine.com" className="transition-colors hover:text-white">domnine.com</a>
        </div>
      </div>
    </footer>
  );
}

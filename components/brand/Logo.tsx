import Link from "next/link";
import { cn } from "@/lib/utils";

/** The D from the DOMN9 mark: a solid letter with a ticket notch cut into its spine. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 28" className={cn("h-6 w-auto", className)} aria-hidden>
      <path
        fillRule="evenodd"
        fill="currentColor"
        d="M2 1h9.5C18.4 1 23 6.2 23 14s-4.6 13-11.5 13H2V17.6a3.6 3.6 0 0 0 0-7.2V1Zm6 7v12h3.2c3.3 0 5.3-2.3 5.3-6s-2-6-5.3-6H8Z"
      />
    </svg>
  );
}

export function Logo({
  href = "/",
  tone = "dark",
  className,
}: {
  href?: string;
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label="DOMN9 home"
      className={cn(
        "inline-flex items-center gap-2 rounded-md",
        tone === "dark" ? "text-ink-800" : "text-white",
        className
      )}
    >
      <LogoMark className={tone === "dark" ? "text-violet-500" : "text-violet-300"} />
      <span className="font-display text-[17px] font-semibold tracking-[0.02em]">
        DOMN<span className={tone === "dark" ? "text-violet-500" : "text-violet-300"}>9</span>
      </span>
    </Link>
  );
}

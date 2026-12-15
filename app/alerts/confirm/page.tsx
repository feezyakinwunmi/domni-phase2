import Link from "next/link";
import type { Metadata } from "next";
import { BellRing, Link2Off } from "lucide-react";
import { AlertsMessage, AlertsShell } from "@/components/alerts/AlertsShell";
import { confirmAlerts } from "@/lib/actions/alerts";
import { manageLink } from "@/lib/alerts/email";

/* ==========================================================================
 * /alerts/confirm?token=…  The link in the "Confirm your alerts" email.
 * Opening it switches the subscription on (double opt-in step 2).
 * ========================================================================== */

export const metadata: Metadata = { title: "Alerts confirmed — Domnine", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ConfirmAlertsPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const result = await confirmAlerts(token);

  if (result === "invalid") {
    return (
      <AlertsShell eyebrow="Event alerts" title="That link didn't work">
        <AlertsMessage icon={<Link2Off className="h-7 w-7" />} title="Link not recognised">
          It may be incomplete. Open it again from the email, or{" "}
          <Link href="/alerts" className="font-medium text-violet-600 underline underline-offset-2">
            sign up again
          </Link>
          .
        </AlertsMessage>
      </AlertsShell>
    );
  }

  return (
    <AlertsShell eyebrow="Event alerts" title="You're all set">
      <AlertsMessage icon={<BellRing className="h-7 w-7" />} title={result === "already" ? "Alerts were already on" : "Alerts are on"}>
        <p>We'll email you when a new event that matches your choices goes live on Domnine.</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/events" className="rounded-[10px] bg-violet-500 px-5 py-3 text-sm font-medium text-white hover:bg-violet-600">
            Browse events now
          </Link>
          <a href={manageLink(token)} className="rounded-[10px] border border-slate-200 px-5 py-3 text-sm font-medium text-ink-800 hover:bg-slate-50">
            Change what I follow
          </a>
        </div>
      </AlertsMessage>
    </AlertsShell>
  );
}

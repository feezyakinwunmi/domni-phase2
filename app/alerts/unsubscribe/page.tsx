import Link from "next/link";
import type { Metadata } from "next";
import { BellOff, Link2Off } from "lucide-react";
import { AlertsMessage, AlertsShell } from "@/components/alerts/AlertsShell";
import { unsubscribeFromAlerts } from "@/lib/actions/alerts";
import { manageLink } from "@/lib/alerts/email";

/* ==========================================================================
 * /alerts/unsubscribe?token=…  The "Unsubscribe" link in every alert.
 *
 * ONE CLICK: opening the link unsubscribes straight away, no button to
 * press, no login. The page then offers a way back in case it was a
 * mistake (the manage page, with "Turn alerts back on").
 * ========================================================================== */

export const metadata: Metadata = { title: "Unsubscribed — Domnine", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const result = await unsubscribeFromAlerts(token);

  if (!result.ok) {
    return (
      <AlertsShell eyebrow="Event alerts" title="That link didn't work">
        <AlertsMessage icon={<Link2Off className="h-7 w-7" />} title="Link not recognised">
          It may be incomplete. Open it again from the email, or use the &ldquo;Unsubscribe&rdquo; button your mail app shows at the
          top of our emails.{" "}
          <Link href="/alerts" className="font-medium text-violet-600 underline underline-offset-2">
            Event alerts
          </Link>
        </AlertsMessage>
      </AlertsShell>
    );
  }

  return (
    <AlertsShell eyebrow="Event alerts" title="You're unsubscribed">
      <AlertsMessage icon={<BellOff className="h-7 w-7" />} title="No more alerts">
        <p>We won't email you about new events again. Your tickets and ticket emails aren't affected.</p>
        <p className="mt-5">
          Changed your mind?{" "}
          <a href={manageLink(token)} className="font-medium text-violet-600 underline underline-offset-2">
            Turn alerts back on
          </a>
        </p>
      </AlertsMessage>
    </AlertsShell>
  );
}

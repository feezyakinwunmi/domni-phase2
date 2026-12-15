import { NextResponse, type NextRequest } from "next/server";
import { runDueAlertJobs } from "@/lib/alerts/sender";

/* ==========================================================================
 * CRON: FINISH SENDING NEW-EVENT ALERTS
 *
 * Most alerts go out within a minute of publishing (lib/alerts/sender.ts
 * starts sending right after the publish). A very long list can need more
 * than one run; this route finishes any job that's still open.
 *
 * Scheduled in vercel.json. Vercel Cron calls it with
 *   Authorization: Bearer <CRON_SECRET>
 * once CRON_SECRET is set in the project's environment variables.
 * Anyone else gets 401. Without CRON_SECRET set, it refuses every call.
 * ========================================================================== */

export const dynamic = "force-dynamic";
// Leave room for the 45-second sending budget plus database work.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await runDueAlertJobs();
  return NextResponse.json({ ok: true, ...result });
}

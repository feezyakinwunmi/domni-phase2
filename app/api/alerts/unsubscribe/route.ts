import { NextResponse, type NextRequest } from "next/server";
import { unsubscribeFromAlerts } from "@/lib/actions/alerts";

/* ==========================================================================
 * ONE-CLICK UNSUBSCRIBE (RFC 8058)
 *
 * Every alert email carries these headers:
 *   List-Unsubscribe:      <https://domnine.com/api/alerts/unsubscribe?token=…>
 *   List-Unsubscribe-Post: List-Unsubscribe=One-Click
 *
 * Gmail, Yahoo and Apple Mail then show their own "Unsubscribe" button,
 * and pressing it makes a POST here. We unsubscribe straight away and
 * answer 200: no page, no login, no second step.
 *
 * A GET (someone opening the address in a browser) is sent on to the
 * normal unsubscribe page, which does the same and shows a message.
 * ========================================================================== */

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const result = await unsubscribeFromAlerts(token);
  // Mail apps only care about the status code.
  return new NextResponse(result.ok ? "Unsubscribed" : "Link not recognised", { status: result.ok ? 200 : 404 });
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const url = new URL("/alerts/unsubscribe", request.nextUrl.origin);
  url.searchParams.set("token", token);
  return NextResponse.redirect(url);
}

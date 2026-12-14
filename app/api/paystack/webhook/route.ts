import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { verifyTicketPurchase } from "@/lib/actions/tickets";
import { verifyProUpgrade } from "@/lib/actions/plan";
import { verifyVotePurchase } from "@/lib/actions/voting";
import { verifyPartnerPayment } from "@/lib/actions/partners";

export async function POST(req: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    console.error("[domn9] PAYSTACK_SECRET_KEY is not set — rejecting webhook");
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  const body = await req.text();
  const signature = req.headers.get("x-paystack-signature") ?? "";
  const hash = crypto.createHmac("sha512", secret).update(body).digest("hex");

  const valid =
    signature.length === hash.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(hash));
  if (!valid) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  try {
    const event = JSON.parse(body);
    const reference: unknown = event?.data?.reference;
    const known =
      typeof reference === "string" &&
      !!(await prisma.transaction.findUnique({ where: { reference }, select: { id: true } }));

    // The Paystack account is shared with other Phantomire products, and Paystack allows only one
    // webhook URL. Pass anything that isn't ours on to the other product, signature intact.
    if (!known && process.env.PAYSTACK_FORWARD_WEBHOOK_URL) {
      const res = await fetch(process.env.PAYSTACK_FORWARD_WEBHOOK_URL, {
        method: "POST",
        headers: { "content-type": "application/json", "x-paystack-signature": signature },
        body,
        signal: AbortSignal.timeout(15000),
      });
      // A failed forward returns an error status so Paystack retries; the retry is forwarded again.
      if (!res.ok) {
        console.error("[domn9] webhook forward failed", res.status);
        return NextResponse.json({ error: "Forward failed" }, { status: 502 });
      }
      return NextResponse.json({ received: true, forwarded: true });
    }

    if (event?.event === "charge.success" && typeof event.data?.reference === "string") {
      const reference = event.data.reference;
      const transaction = await prisma.transaction.findUnique({ where: { reference }, select: { type: true } });

      if (transaction?.type === "PLAN_UPGRADE") {
        await verifyProUpgrade(reference);
      } else if (transaction?.type === "TICKET_PURCHASE") {
        const result = await verifyTicketPurchase(reference);
        if (!result.success) console.error("[domn9] webhook ticket verify failed", reference, result.error);
      } else if (transaction?.type === "VOTE_PURCHASE") {
        const result = await verifyVotePurchase(reference);
        if (!result.success) console.error("[domn9] webhook vote verify failed", reference, result.error);
      } else if (transaction?.type === "PARTNER_PAYMENT") {
        const result = await verifyPartnerPayment(reference);
        if (!result.success) console.error("[domn9] webhook partner verify failed", reference, result.error);
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[domn9] webhook error", err);
    // 500 makes Paystack retry later, which is what we want for transient DB errors.
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}

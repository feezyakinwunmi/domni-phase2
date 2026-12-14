import { getPromoStatus } from "@/lib/billing/promo";

const DOMNI_PLATFORM_FEE_BASIS_POINTS = 300;
const DOMNI_MINIMUM_FEE_KOBO = 5_000;
const PAYSTACK_LOCAL_FEE_BASIS_POINTS = 150;
const PAYSTACK_FLAT_FEE_KOBO = 10_000;
const PAYSTACK_FLAT_FEE_WAIVER_THRESHOLD_KOBO = 250_000;
const PAYSTACK_LOCAL_FEE_CAP_KOBO = 200_000;

/** Who carries DOMN9's fee and Paystack's fee on a sale. */
export type FeesPaidBy = "organizer" | "buyer";

export type SaleFees = {
  /** Ticket price × quantity. */
  subtotalKobo: number;
  /** What the buyer is charged: subtotal, plus the booking fee when the buyer pays fees. */
  chargeKobo?: number;
  /** Booking fee added on top of the subtotal (0 when the organizer pays fees). */
  buyerFeeKobo?: number;
  feesPaidBy?: FeesPaidBy;
  domniFeeKobo: number;
  estimatedPaystackFeeKobo: number;
  estimatedOrganizerNetKobo: number;
  promoApplied: boolean;
  promoEndsAt: string;
};

function calculatePercentageFeeKobo(amountKobo: number, basisPoints: number) {
  return Math.ceil((amountKobo * basisPoints) / 10_000);
}

/** Paystack's local card fee on an amount actually charged. */
export function paystackFeeKobo(chargeKobo: number) {
  return Math.min(
    calculatePercentageFeeKobo(chargeKobo, PAYSTACK_LOCAL_FEE_BASIS_POINTS) +
      (chargeKobo >= PAYSTACK_FLAT_FEE_WAIVER_THRESHOLD_KOBO ? PAYSTACK_FLAT_FEE_KOBO : 0),
    PAYSTACK_LOCAL_FEE_CAP_KOBO
  );
}

/** Smallest charge that still leaves `netKobo` after Paystack takes its fee. */
function grossUp(netKobo: number) {
  let charge = netKobo;
  for (let i = 0; i < 10; i++) {
    const next = netKobo + paystackFeeKobo(charge);
    if (next === charge) break;
    charge = next;
  }
  // Round up to a whole naira; Paystack's fee on the extra kobo can't eat into the net.
  charge = Math.ceil(charge / 100) * 100;
  while (charge - paystackFeeKobo(charge) < netKobo) charge += 100;
  return charge;
}

export function calculateSaleFees({
  subtotalKobo,
  organizerCreatedAt,
  feesPaidBy = "organizer",
}: {
  subtotalKobo: number;
  organizerCreatedAt: Date;
  feesPaidBy?: FeesPaidBy;
}): SaleFees {
  const promo = getPromoStatus(organizerCreatedAt);

  const domniFeeKobo = promo.isActive
    ? 0
    : Math.max(calculatePercentageFeeKobo(subtotalKobo, DOMNI_PLATFORM_FEE_BASIS_POINTS), DOMNI_MINIMUM_FEE_KOBO);

  // Buyer pays: add a booking fee so the organizer still receives the full ticket price.
  const chargeKobo = feesPaidBy === "buyer" && subtotalKobo > 0 ? grossUp(subtotalKobo + domniFeeKobo) : subtotalKobo;
  const estimatedPaystackFeeKobo = paystackFeeKobo(chargeKobo);

  return {
    subtotalKobo,
    chargeKobo,
    buyerFeeKobo: chargeKobo - subtotalKobo,
    feesPaidBy,
    domniFeeKobo,
    estimatedPaystackFeeKobo,
    estimatedOrganizerNetKobo: Math.max(0, chargeKobo - domniFeeKobo - estimatedPaystackFeeKobo),
    promoApplied: promo.isActive,
    promoEndsAt: promo.endsAt.toISOString(),
  };
}

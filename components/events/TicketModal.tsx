"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { startNavProgress } from "@/components/ui/nav-progress";
import { AlertCircle, Loader2, Minus, Plus, Ticket, X } from "lucide-react";
import { initializeTicketPurchase, verifyTicketPurchase } from "@/lib/actions/tickets";
import { RegistrationFields } from "@/components/forms/RegistrationFields";
import { validateRegistration, type RegistrationFieldDef } from "@/lib/event-details";
import { formatNaira } from "@/lib/format";
import { useSubmitLock } from "@/lib/use-submit-lock";
import { ensurePaystack, PAYSTACK_UNAVAILABLE } from "@/lib/paystack-client";
import { calculateSaleFees, type FeesPaidBy } from "@/lib/billing/fees";

interface TicketModalProps {
  ticketTypeId: string;
  ticketTitle: string;
  priceKobo: number;
  remaining: number;
  showRemaining?: boolean;
  /** "buyer" adds a booking fee on top; the server computes the same figure. */
  feesPaidBy?: FeesPaidBy;
  organizerCreatedAt?: string;
  maxPerBuyer: number | null;
  disabled?: boolean;
  disabledReason?: string;
  registrationFields: RegistrationFieldDef[];
  nameLabel: string;
  emailLabel: string;
}

const MAX_PER_ORDER = 20;

export function TicketModal({
  ticketTypeId,
  ticketTitle,
  priceKobo,
  remaining,
  showRemaining = false,
  feesPaidBy = "organizer",
  organizerCreatedAt,
  maxPerBuyer,
  disabled,
  disabledReason,
  registrationFields,
  nameLabel,
  emailLabel,
}: TicketModalProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const maxQty = Math.max(1, Math.min(remaining, maxPerBuyer ?? MAX_PER_ORDER, MAX_PER_ORDER));
  const isFree = priceKobo === 0;
  const fees =
    !isFree && feesPaidBy === "buyer" && organizerCreatedAt
      ? calculateSaleFees({ subtotalKobo: priceKobo * quantity, organizerCreatedAt: new Date(organizerCreatedAt), feesPaidBy })
      : null;
  const totalKobo = fees?.chargeKobo ?? priceKobo * quantity;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !loading && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, loading]);

  function clearFieldError(key: string) {
    if (fieldErrors[key]) setFieldErrors(({ [key]: _, ...rest }) => rest);
  }

  const lock = useSubmitLock();
  const handleContinue = () => lock(handleContinueImpl);

  async function handleContinueImpl() {
    setError(null);

    const errors = validateRegistration(registrationFields, { name, email, answers }, { nameLabel, emailLabel });
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setError("Please fix the highlighted fields.");
      return;
    }

    setLoading(true);
    try {
      const res = await initializeTicketPurchase({ ticketTypeId, quantity, name, email, answers });

      if (res.status === "error") {
        setFieldErrors(res.fieldErrors ?? {});
        setError(res.error);
        setLoading(false);
        return;
      }

      if (res.status === "issued") {
        startNavProgress();
        router.push(res.redirect);
        return;
      }

      if (!(await ensurePaystack()) || !window.PaystackPop) {
        setError(PAYSTACK_UNAVAILABLE);
        setLoading(false);
        return;
      }

      window.PaystackPop.setup({
        key: res.publicKey,
        email: res.email,
        amount: res.amountKobo,
        ref: res.reference,
        ...res.split,
        onClose: () => setLoading(false),
        callback: (response) => {
          verifyTicketPurchase(response.reference)
            .then((verifyRes) => {
              if (verifyRes.success) {
                startNavProgress();
                router.push(verifyRes.redirect);
              } else {
                setError(verifyRes.error);
                setLoading(false);
              }
            })
            .catch(() => {
              setError(`We couldn't confirm your payment. Keep this reference: ${response.reference}`);
              setLoading(false);
            });
        },
      }).openIframe();
    } catch {
      setError("Network problem — please check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          if (!isFree) void ensurePaystack(); // warm up the payment window while they fill the form
        }}
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
        className={`mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-medium transition-colors ${
          disabled ? "bg-slate-100 text-slate-500" : "bg-violet-500 text-white hover:bg-violet-600"
        }`}
      >
        {!disabled && <Ticket className="h-4 w-4" />}
        {disabled ? disabledReason || "Unavailable" : isFree ? "Register" : "Get tickets"}
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[999] flex items-end justify-center bg-ink-900/50 sm:items-center sm:p-4"
            onClick={() => !loading && setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`tt-title-${ticketTypeId}`}
          >
            <div
              className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white motion-safe:animate-[rise_300ms_cubic-bezier(0.22,1,0.36,1)] sm:rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
                <div className="min-w-0">
                  <h2 id={`tt-title-${ticketTypeId}`} className="truncate text-lg font-medium text-ink-800">
                    {ticketTitle}
                  </h2>
                  <p className="text-sm text-slate-500">{isFree ? "Free" : `${formatNaira(priceKobo)} per ticket`}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={loading}
                  className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form
                noValidate
                className="flex min-h-0 flex-1 flex-col"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleContinue();
                }}
              >
                <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
                  <RegistrationFields
                    idPrefix={`tt-${ticketTypeId}`}
                    nameLabel={nameLabel}
                    emailLabel={emailLabel}
                    name={name}
                    email={email}
                    onNameChange={(v) => {
                      setName(v);
                      clearFieldError("__name");
                    }}
                    onEmailChange={(v) => {
                      setEmail(v);
                      clearFieldError("__email");
                    }}
                    fields={registrationFields}
                    answers={answers}
                    onAnswerChange={(id, v) => {
                      setAnswers((prev) => ({ ...prev, [id]: v }));
                      clearFieldError(id);
                    }}
                    errors={fieldErrors}
                  />

                  {maxQty > 1 && (
                    <div className="mt-6 flex items-center justify-between">
                      <span className="text-sm font-medium text-ink-700">Tickets</span>
                      <div className="flex items-center rounded-[10px] border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          disabled={quantity <= 1}
                          className="flex h-11 w-11 items-center justify-center text-ink-800 hover:bg-slate-50 disabled:text-slate-300"
                          aria-label="Fewer tickets"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-10 text-center text-base font-medium tabular-nums" aria-live="polite">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                          disabled={quantity >= maxQty}
                          className="flex h-11 w-11 items-center justify-center text-ink-800 hover:bg-slate-50 disabled:text-slate-300"
                          aria-label="More tickets"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                  {quantity >= maxQty && maxQty > 1 && (
                    <p className="mt-2 text-right text-[13px] text-slate-500">
                      {showRemaining || maxQty === Math.min(maxPerBuyer ?? MAX_PER_ORDER, MAX_PER_ORDER)
                        ? `Maximum ${maxQty} per order`
                        : "That's the most you can buy right now"}
                    </p>
                  )}

                  {error && (
                    <div role="alert" className="mt-5 flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      {error}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-100 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-4">
                  {!isFree && fees && (
                    <dl className="mb-2 space-y-1 text-[13px] text-slate-500">
                      <div className="flex justify-between">
                        <dt>
                          {quantity} × {formatNaira(priceKobo)}
                        </dt>
                        <dd className="tabular-nums">{formatNaira(priceKobo * quantity)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Booking fee</dt>
                        <dd className="tabular-nums">{formatNaira(fees.buyerFeeKobo ?? 0)}</dd>
                      </div>
                    </dl>
                  )}
                  {!isFree && (
                    <div className="mb-3 flex items-baseline justify-between text-sm">
                      <span className="text-slate-500">Total</span>
                      <span className="text-lg font-medium tabular-nums text-ink-800">{formatNaira(totalKobo)}</span>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-violet-500 text-[15px] font-medium text-white transition-colors hover:bg-violet-600 disabled:opacity-70"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    {loading ? (isFree ? "Registering" : "Opening payment") : isFree ? "Confirm registration" : "Continue to payment"}
                  </button>
                  {!isFree && <p className="mt-2 text-center text-xs text-slate-500">Secure payment by Paystack</p>}
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const plans = [
  {
    name: "Free",
    price: "₦0",
    period: "",
    summary: "For your first events",
    cta: { label: "Start free", href: "/signup" },
    features: [
      "Up to 10 events a month",
      "Up to 10 voting campaigns a month",
      "3 ticket designs",
      "Unlimited ticket sales",
      "QR check-in",
      "Sales dashboard",
      "Email support",
    ],
    highlighted: false,
  },
  {
    name: "Pro",
    price: "₦5,000",
    period: "per month",
    summary: "For organizers who run events often",
    cta: { label: "Upgrade to Pro", href: "/organizer/settings" },
    features: [
      "Unlimited events and voting campaigns",
      "All ticket designs",
      "Your logo, colours and backgrounds on tickets",
      "No DOMNINE branding",
      "Downloadable reports",
      "Custom registration forms",
      "Priority support",
    ],
    highlighted: true,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-16 bg-white py-20 md:py-28">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-medium leading-tight tracking-[-0.02em] text-ink-800 md:text-[40px]">Pricing</h2>
        <p className="mt-4 max-w-[36rem] text-[17px] leading-7 text-slate-500">
          Start free and upgrade when you run events every month. Free events stay free for attendees.
        </p>

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={cn(
                "flex flex-col rounded-2xl border p-6 transition-shadow duration-200 hover:shadow-float sm:p-8",
                plan.highlighted ? "border-ink-800 bg-ink-800 text-white" : "border-slate-200 bg-white"
              )}
            >
              <h3 className="text-base font-medium">{plan.name}</h3>
              <p className={cn("mt-1 text-sm", plan.highlighted ? "text-slate-400" : "text-slate-500")}>{plan.summary}</p>

              <p className="mt-6 flex items-baseline gap-2">
                <span className="font-display text-[40px] font-medium leading-none tabular-nums tracking-[-0.02em]">{plan.price}</span>
                {plan.period && <span className={cn("text-sm", plan.highlighted ? "text-slate-400" : "text-slate-500")}>{plan.period}</span>}
              </p>

              <ul className={cn("mt-8 flex-1 space-y-3 border-t pt-6", plan.highlighted ? "border-white/10" : "border-slate-200")}>
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-[15px] leading-6">
                    <Check className={cn("mt-1 h-4 w-4 shrink-0", plan.highlighted ? "text-violet-300" : "text-violet-500")} strokeWidth={2} />
                    <span className={plan.highlighted ? "text-slate-200" : "text-slate-600"}>{f}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={plan.cta.href}
                data-press
                className={cn(buttonVariants({ size: "lg", variant: plan.highlighted ? "light" : "secondary" }), "mt-8 w-full")}
              >
                {plan.cta.label}
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-[15px] leading-7 text-slate-600">
          <p className="font-medium text-ink-800">Fees on paid sales</p>
          <p className="mt-1">
            In your first calendar month DOMNINE takes no platform fee, only Paystack&apos;s processing charge. After that it&apos;s
            3% per paid order, with a ₦50 minimum. Free tickets and free votes cost nothing.
          </p>
        </div>
      </div>
    </section>
  );
}

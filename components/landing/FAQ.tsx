import { ChevronDown } from "lucide-react";

const faqs = [
  {
    q: "Can I name my own ticket types?",
    a: "Yes. Pick a preset like VIP or Early Bird, or type anything, like \"Golden Circle\" or \"Couples Pass\". Each type has its own price and quantity.",
  },
  {
    q: "How does check-in work without a scanner?",
    a: "Each ticket has a unique QR code. Your door staff open the check-in page on any phone and scan with the camera. A ticket can only be admitted once.",
  },
  {
    q: "When do I get paid?",
    a: "Add your bank account in settings. Each payment is split by Paystack and your share settles straight to your account on Paystack's normal schedule, usually the next business day.",
  },
  {
    q: "Do attendees and voters need an account?",
    a: "No. They buy tickets or vote with just their name and email, and get their tickets on screen and by download.",
  },
  {
    q: "Can I sell exhibition stands and sponsorship?",
    a: "Yes. Add packages priced per stand, per square metre or on request. Partners apply from your event page, you approve them, and they pay online.",
  },
];

export function FAQ() {
  return (
    <section className="bg-slate-50 py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
        <h2 className="font-display text-3xl font-medium leading-tight tracking-[-0.02em] text-ink-800 md:text-[40px]">Questions organizers ask</h2>

        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {faqs.map((faq, i) => (
            <details key={faq.q} className="group" open={i === 0}>
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-left [&::-webkit-details-marker]:hidden">
                <span className="text-base font-medium text-ink-800 transition-colors group-hover:text-violet-600">{faq.q}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="pb-5 pr-8 text-[15px] leading-7 text-slate-500">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

import { Banknote, ClipboardList, Handshake, QrCode, Ticket, Vote } from "lucide-react";

const features = [
  {
    icon: Ticket,
    title: "Tickets in any shape",
    description:
      "Early bird, VIP, table for six or a free RSVP. Nine ticket designs you can recolour, brand with your logo and download.",
  },
  {
    icon: ClipboardList,
    title: "Registration forms you write",
    description:
      "Rename any field, add your own questions and drag them into order. Ask for a photo and it prints on the ticket.",
  },
  {
    icon: QrCode,
    title: "Check-in from any phone",
    description:
      "Every ticket has its own QR code. Scan at the door and see valid, already used or not found straight away.",
  },
  {
    icon: Vote,
    title: "Paid and free voting",
    description:
      "Add nominees with photos, set a price per vote and share one link. The leaderboard moves as payments clear.",
  },
  {
    icon: Handshake,
    title: "Sponsors and exhibitors",
    description:
      "List stands per square metre, logo placements and sponsor tiers. Partners apply, you approve, they pay online.",
  },
  {
    icon: Banknote,
    title: "Paid to your bank",
    description:
      "Add your account once. Paystack splits every payment and settles your share directly to you, not through us.",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-16 bg-slate-50 py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="max-w-[22ch] font-display text-3xl font-medium leading-tight tracking-[-0.02em] text-ink-800 md:text-[40px]">
          Everything between the announcement and the last guest through the door
        </h2>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.title}
              className="group rounded-2xl border border-slate-200 bg-white p-6 transition-[border-color,box-shadow] duration-200 hover:border-violet-200 hover:shadow-float"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-violet-50 text-violet-600 transition-colors duration-200 group-hover:bg-violet-500 group-hover:text-white">
                <f.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
              </span>
              <h3 className="mt-5 text-base font-medium text-ink-800">{f.title}</h3>
              <p className="mt-2 text-[15px] leading-6 text-slate-500">{f.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

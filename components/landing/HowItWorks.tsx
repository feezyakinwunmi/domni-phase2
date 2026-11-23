const steps = [
  {
    label: "Set up the event",
    description: "Name it, add sections like Awards Night or After Party, and set the date and venue.",
  },
  {
    label: "Add tickets and a form",
    description: "Pick ticket types from presets or type your own, then choose what attendees fill in.",
  },
  {
    label: "Publish and share",
    description: "You get one link for tickets, sponsorship and comments. Sales show on your dashboard as they happen.",
  },
  {
    label: "Scan at the door",
    description: "Open the scanner on any phone. No extra hardware, no printed lists.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-16 bg-white py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="font-display text-3xl font-medium leading-tight tracking-[-0.02em] text-ink-800 md:text-[40px]">
          Live in four steps
        </h2>

        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <li key={step.label} className="group relative rounded-2xl border border-slate-200 bg-white p-6 transition-[border-color,box-shadow] duration-200 hover:border-violet-200 hover:shadow-float">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 font-mono text-sm text-violet-600 transition-colors duration-200 group-hover:border-violet-500 group-hover:bg-violet-500 group-hover:text-white">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-6 text-base font-medium text-ink-800">{step.label}</h3>
              <p className="mt-2 text-[15px] leading-6 text-slate-500">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

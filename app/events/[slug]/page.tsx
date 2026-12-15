import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Building2, CalendarDays, Clock3, MapPin, Ticket } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { TicketModal } from "@/components/events/TicketModal";
import { FindTicketForm } from "@/components/events/FindTicketForm";
import { ticketEmailConfigured } from "@/lib/ticket-email";
import { Navbar } from "@/components/landing/Navbar";
import { EventCommentsSheet } from "@/components/events/EventCommentsSheet";
import { EventTabs } from "@/components/events/EventTabs";
import { EventHero } from "@/components/events/EventHero";
import { PartnerPackagesSection } from "@/components/partners/PartnerPackagesSection";
import { formatDate, formatNaira, formatTime } from "@/lib/format";
import { ACTIVE_FIELD_WHERE, isUnlimitedQuantity, normalizeOptions, parseEventDetails } from "@/lib/event-details";

interface EventDetailsPageProps {
  params: Promise<{ slug: string }>;
}

function getEvent(slug: string) {
  return prisma.event.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: {
      // Only questions still on the form; retired ones keep their answers but never show here.
      registrationFields: { where: ACTIVE_FIELD_WHERE, orderBy: { sortOrder: "asc" } },
      organizer: { select: { createdAt: true } },
      _count: { select: { event_comments: true } },
      partnerPackages: { orderBy: { sortOrder: "asc" } },
      partnerApplications: {
        where: { status: "PAID", logoUrl: { not: null }, package: { showOnEventPage: true } },
        orderBy: { createdAt: "asc" },
        select: { id: true, companyName: true, logoUrl: true, website: true, package: { select: { category: true, sortOrder: true } } },
      },
      sections: {
        orderBy: { sortOrder: "asc" },
        include: { ticketTypes: { orderBy: { createdAt: "asc" } } },
      },
    },
  });
}

export async function generateMetadata({ params }: EventDetailsPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEvent(slug).catch(() => null);
  if (!event) return { title: "Event not found — DOMN9" };
  return {
    title: `${event.title} — DOMN9`,
    description: event.description?.slice(0, 160) ?? undefined,
    openGraph: event.coverImage ? { images: [event.coverImage] } : undefined,
  };
}

export default async function EventDetailsPage({ params }: EventDetailsPageProps) {
  const { slug } = await params;
  const event = await getEvent(slug);
  if (!event) notFound();

  const details = parseEventDetails(event.details);
  const partnerPackages = event.partnerPackages.map((p) => ({
    id: p.id,
    category: p.category,
    title: p.title,
    description: p.description,
    benefits: p.benefits,
    pricingModel: p.pricingModel,
    priceKobo: p.priceKobo,
    unitLabel: p.unitLabel,
    minUnits: p.minUnits,
    maxUnits: p.maxUnits,
    quantity: p.quantity,
    quantityTaken: p.quantityTaken,
    requiresApproval: p.requiresApproval,
    highlight: p.highlight,
    logoOnTicket: p.logoOnTicket,
  }));
  // Sponsors first (by package order), then exhibitors and the rest.
  const partnerWall = [...event.partnerApplications].sort(
    (a, b) => Number(a.package.category !== "SPONSORSHIP") - Number(b.package.category !== "SPONSORSHIP") || a.package.sortOrder - b.package.sortOrder
  );
  const now = new Date();
  const effectiveEnd = event.endsAt ?? new Date(event.startsAt.getTime() + 24 * 60 * 60 * 1000);
  const hasEnded = effectiveEnd < now;
  const hasStarted = event.startsAt <= now;

  const registrationFields = event.registrationFields.map((field) => ({
    id: field.id,
    label: field.label,
    type: field.type,
    placeholder: field.placeholder,
    required: field.required ?? false,
    options: normalizeOptions(field.options),
  }));

  // "Lost your ticket?" form: needs a Phone question (to show the ticket on
  // screen) or ticket emails set up (to email it). Hidden if neither works.
  const phoneField = event.registrationFields.find((f) => f.type === "phone");
  const showFindTicket = Boolean(phoneField) || ticketEmailConfigured();

  const allTickets = event.sections.flatMap((s) => s.ticketTypes);
  const cheapest = allTickets.length ? Math.min(...allTickets.map((t) => t.priceKobo)) : null;

  const infoRows = [
    { icon: <CalendarDays className="h-[18px] w-[18px] text-slate-400" strokeWidth={1.75} />, label: "Date", value: formatDate(event.startsAt) },
    {
      icon: <Clock3 className="h-[18px] w-[18px] text-slate-400" strokeWidth={1.75} />,
      label: "Time",
      value: event.endsAt ? `${formatTime(event.startsAt)} – ${formatTime(event.endsAt)}` : formatTime(event.startsAt),
    },
    { icon: <MapPin className="h-[18px] w-[18px] text-slate-400" strokeWidth={1.75} />, label: details.venueLabel, value: event.venue || "TBA" },
    ...(event.schoolName
      ? [{ icon: <Building2 className="h-[18px] w-[18px] text-slate-400" strokeWidth={1.75} />, label: details.hostLabel, value: event.schoolName }]
      : []),
  ];

  const ticketsContent = (
    <div className="space-y-6">
      {event.sections.map((section) => (
        <div key={section.id}>
          <div className="mb-4">
            <h3 className="text-lg font-medium text-ink-800">{section.title}</h3>
            {section.description && <p className="mt-1 text-[15px] text-slate-500">{section.description}</p>}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {section.ticketTypes.map((ticket) => {
              const remaining = Math.max(0, ticket.quantity - ticket.quantitySold);
              const notYet = ticket.salesStartAt && ticket.salesStartAt > now;
              const closed = ticket.salesEndAt && ticket.salesEndAt < now;
              const disabledReason = hasEnded
                ? "Event ended"
                : remaining === 0
                  ? "Sold out"
                  : notYet
                    ? `On sale ${formatDate(ticket.salesStartAt!)}`
                    : closed
                      ? "Sales closed"
                      : undefined;

              return (
                <div key={ticket.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h4 className="text-base font-medium text-ink-800">{ticket.title}</h4>
                      {ticket.description && <p className="mt-1 text-sm text-slate-500">{ticket.description}</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-base font-medium tabular-nums text-ink-800">
                        {ticket.priceKobo === 0 ? "Free" : formatNaira(ticket.priceKobo)}
                      </p>
                      {ticket.priceKobo > 0 && details.feesPaidBy === "buyer" && (
                        <p className="text-[12px] text-slate-500">+ booking fee</p>
                      )}
                    </div>
                  </div>

                  {ticket.perks.length > 0 && (
                    <ul className="mt-3 space-y-1 text-sm text-slate-600">
                      {ticket.perks.map((perk) => (
                        <li key={perk} className="flex gap-2">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                          {perk}
                        </li>
                      ))}
                    </ul>
                  )}

                  {remaining === 0 ? (
                    <p className="mt-4 text-[13px] text-red-600">Sold out</p>
                  ) : details.showRemaining && !isUnlimitedQuantity(ticket.quantity) ? (
                    <p className={`mt-4 text-[13px] ${remaining <= 10 ? "text-amber-700" : "text-slate-500"}`}>
                      {remaining <= 10 ? `Only ${remaining} left` : `${remaining} available`}
                    </p>
                  ) : null}

                  <div className="mt-auto">
                    <TicketModal
                      ticketTypeId={ticket.id}
                      ticketTitle={ticket.title}
                      priceKobo={ticket.priceKobo}
                      remaining={remaining}
                      showRemaining={details.showRemaining}
                      feesPaidBy={details.feesPaidBy}
                      organizerCreatedAt={event.organizer.createdAt.toISOString()}
                      maxPerBuyer={ticket.maxPerBuyer}
                      disabled={!!disabledReason}
                      disabledReason={disabledReason}
                      registrationFields={registrationFields}
                      nameLabel={details.nameLabel}
                      emailLabel={details.emailLabel}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {event.sections.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Tickets aren&apos;t on sale yet. Check back soon.
        </p>
      )}
      {showFindTicket && (
        <FindTicketForm
          eventId={event.id}
          askPhone={Boolean(phoneField)}
          phoneLabel={phoneField?.label || "Phone number"}
          emailLabel={details.emailLabel}
        />
      )}
    </div>
  );

  const status = hasEnded ? "Ended" : hasStarted ? "Happening now" : null;

  return (
    <main className="min-h-screen bg-slate-50 pb-28 lg:pb-20">
      <Navbar tone="dark" />

      <EventHero
        title={event.title}
        coverImage={event.coverImage}
        effect={details.heroEffect}
        tagline={details.heroTagline || undefined}
        eyebrow={
          event.schoolName || status ? (
            <>
              {event.schoolName && <span>{event.schoolName}</span>}
              {event.schoolName && status && <span className="mx-2 text-white/30">·</span>}
              {status && <span className={hasEnded ? "" : "font-medium text-emerald-300"}>{status}</span>}
            </>
          ) : undefined
        }
        date={formatDate(event.startsAt)}
        time={event.endsAt ? `${formatTime(event.startsAt)} – ${formatTime(event.endsAt)}` : formatTime(event.startsAt)}
        venue={event.venue || "TBA"}
        priceLabel={cheapest === null ? "Coming soon" : cheapest === 0 ? "Free" : formatNaira(cheapest)}
        ended={hasEnded}
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 pt-10 lg:grid-cols-[1fr_340px] lg:pt-14">
          <div className="min-w-0">
            {event.description && (
              <section>
                <h2 className="text-lg font-medium text-ink-800">About this event</h2>
                <p className="mt-3 whitespace-pre-line text-[15px] leading-7 text-slate-600">{event.description}</p>
              </section>
            )}

            {details.extras.length > 0 && (
              <dl className="mt-8 grid gap-3 sm:grid-cols-2">
                {details.extras.map((x) => (
                  <div key={x.id} className="rounded-xl border border-slate-200 bg-white p-4">
                    <dt className="text-[13px] text-slate-500">{x.label}</dt>
                    <dd className="mt-1 whitespace-pre-line text-[15px] font-medium text-ink-800">{x.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div id="tickets" className="mt-12 scroll-mt-20">
              {partnerPackages.length > 0 ? (
                <EventTabs
                  partnerLabel={details.partnerTabLabel}
                  tickets={ticketsContent}
                  partners={
                    <div className="space-y-8">
                      <div>
                        <h2 className="text-lg font-medium text-ink-800">Sponsor or exhibit at {event.title}</h2>
                        <p className="mt-1 max-w-2xl text-[15px] leading-6 text-slate-500">
                          Sponsorship, exhibition space, advertising and vendor spots. Pick a package to book or apply.
                        </p>
                      </div>
                      <PartnerPackagesSection packages={partnerPackages} />
                    </div>
                  }
                />
              ) : (
                <>
                  <h2 className="mb-5 text-lg font-medium text-ink-800">Tickets</h2>
                  {ticketsContent}
                </>
              )}
            </div>

            {partnerWall.length > 0 && (
              <section className="mt-12">
                <h2 className="text-sm text-slate-500">Sponsors and exhibitors</h2>
                <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {partnerWall.map((p) => {
                    const logo = <img src={p.logoUrl!} alt={p.companyName} loading="lazy" className="max-h-12 max-w-full object-contain" />;
                    return (
                      <li key={p.id} title={p.companyName}>
                        {p.website ? (
                          <a
                            href={p.website}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="flex h-20 items-center justify-center rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
                          >
                            {logo}
                          </a>
                        ) : (
                          <div className="flex h-20 items-center justify-center rounded-xl border border-slate-200 bg-white p-4">{logo}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <div className="mt-12">
              <EventCommentsSheet variant="section" eventId={event.id} eventTitle={event.title} count={event._count.event_comments} />
            </div>
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6">
              <p className="text-[13px] text-slate-500">{cheapest === null ? "Tickets" : "Tickets from"}</p>
              <p className="mt-1 font-display text-[28px] font-medium tabular-nums text-ink-800">
                {cheapest === null ? "Coming soon" : cheapest === 0 ? "Free" : formatNaira(cheapest)}
              </p>

              <dl className="mt-5 space-y-3 border-t border-slate-200 pt-5 text-sm">
                {infoRows.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-4">
                    <dt className="text-slate-500">{row.label}</dt>
                    <dd className="text-right font-medium text-ink-800">{row.value}</dd>
                  </div>
                ))}
              </dl>

              <a
                href="#tickets"
                data-press
                aria-disabled={hasEnded || undefined}
                className={`mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-[10px] text-sm font-medium ${
                  hasEnded ? "pointer-events-none bg-slate-100 text-slate-500" : "bg-violet-500 text-white hover:bg-violet-600"
                }`}
              >
                <Ticket className="h-4 w-4" />
                {hasEnded ? "Event ended" : "Get tickets"}
              </a>
              {partnerPackages.length > 0 && !hasEnded && (
                <a
                  href="#partner"
                  data-press
                  className="mt-2 flex h-11 w-full items-center justify-center rounded-[10px] border border-slate-200 text-sm font-medium text-ink-800 hover:bg-slate-50"
                >
                  {details.partnerTabLabel}
                </a>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Phones: the buy button stays in reach while scrolling. */}
      {!hasEnded && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500">{cheapest === null ? "Tickets" : "From"}</p>
              <p className="truncate text-base font-medium tabular-nums text-ink-800">
                {cheapest === null ? "Coming soon" : cheapest === 0 ? "Free" : formatNaira(cheapest)}
              </p>
            </div>
            <a
              href="#tickets"
              data-press
              className="flex h-12 items-center justify-center gap-2 rounded-[10px] bg-violet-500 px-6 text-sm font-medium text-white"
            >
              <Ticket className="h-4 w-4" /> Get tickets
            </a>
          </div>
        </div>
      )}
    </main>
  );
}

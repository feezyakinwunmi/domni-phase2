import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  MapPin,
  Pencil,
  QrCode,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isUuid } from "@/lib/errors";
import { formatDateTime, formatNaira } from "@/lib/format";
import { ACTIVE_FIELD_WHERE, isUnlimitedQuantity, parseEventDetails, totalCapacity } from "@/lib/event-details";
import { Button, buttonVariants } from "@/components/ui/button";
import { PublishButton } from "@/components/events/publish-button";
import { DeleteButton } from "@/components/events/delete-button";
import { PartnerApplicationsManager } from "@/components/partners/PartnerApplicationsManager";
import { hasUnits, unitNoun } from "@/lib/partners";
import { AttendeesTable } from "@/components/organizer/AttendeesTable";
import { DASHBOARD_ATTENDEE_LIMIT, loadAttendees } from "@/lib/attendees-server";

interface EventPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; updated?: string }>;
}

const STATUS_STYLES: Record<string, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-700",
  DRAFT: "bg-amber-100 text-amber-700",
  ENDED: "bg-slate-100 text-slate-600",
  CANCELLED: "bg-red-100 text-red-700",
};

const TICKET_STATUS_STYLES: Record<string, string> = {
  VALID: "bg-slate-100 text-slate-600",
  CHECKED_IN: "bg-emerald-100 text-emerald-700",
  REFUNDED: "bg-amber-100 text-amber-700",
  VOID: "bg-red-100 text-red-700",
};

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; tone: string }) {
  return (
    // Two of these sit side by side on a phone, so the icon stacks above the numbers there
    // and moves beside them from the sm breakpoint, where there is room.
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
      <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-3">
        <div className={`shrink-0 rounded-xl p-2.5 sm:p-3 ${tone}`}>{icon}</div>
        <div className="min-w-0">
          <p className="break-words text-[13px] leading-snug text-slate-500 sm:text-sm">{label}</p>
          <p className="mt-1 break-words text-xl font-semibold text-slate-900 sm:text-2xl">{value}</p>
        </div>
      </div>
    </div>
  );
}

export default async function OrganizerEventPage({ params, searchParams }: EventPageProps) {
  const { id } = await params;
  const { created, updated } = await searchParams;
  if (!isUuid(id)) notFound();

  const user = await getCurrentUser();
  if (!user) redirect(`/login?redirectedFrom=/organizer/events/${id}`);

  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      sections: {
        orderBy: { sortOrder: "asc" },
        include: { ticketTypes: { orderBy: { createdAt: "asc" } } },
      },
      // Only questions still on the form; retired ones keep their answers but never show here.
      registrationFields: { where: ACTIVE_FIELD_WHERE, orderBy: { sortOrder: "asc" } },
      partnerPackages: { orderBy: { sortOrder: "asc" } },
      partnerApplications: { orderBy: { createdAt: "desc" }, include: { package: true } },
    },
  });

  if (!event || event.organizerId !== user.id) notFound();

  const [attendees, attendeeCount, checkedIn] = await Promise.all([
    loadAttendees(id, { limit: DASHBOARD_ATTENDEE_LIMIT }),
    prisma.ticket.count({ where: { ticketType: { section: { eventId: id } } } }),
    prisma.ticket.count({ where: { ticketType: { section: { eventId: id } }, status: "CHECKED_IN" } }),
  ]);

  const details = parseEventDetails(event.details);
  const ticketTypes = event.sections.flatMap((s) => s.ticketTypes);
  const totalTickets = totalCapacity(ticketTypes) ?? "Unlimited";
  const totalSold = ticketTypes.reduce((n, t) => n + t.quantitySold, 0);
  const totalRevenue = ticketTypes.reduce((n, t) => n + t.priceKobo * t.quantitySold, 0);
  const shownFields = event.registrationFields.filter((f) => f.type !== "photo").slice(0, 3);
  const partnerApps = event.partnerApplications.map((a) => ({
    id: a.id,
    companyName: a.companyName,
    contactName: a.contactName,
    email: a.email,
    phone: a.phone,
    website: a.website,
    logoUrl: a.logoUrl,
    notes: a.notes,
    units: a.units,
    unitText: hasUnits(a.package) ? `${a.units} ${unitNoun(a.package, a.units)}` : null,
    amountKobo: a.amountKobo,
    status: a.status,
    organizerNote: a.organizerNote,
    createdAt: a.createdAt.toISOString(),
    packageTitle: a.package.title,
    onRequest: a.package.pricingModel === "ON_REQUEST",
  }));
  const partnerRevenue = event.partnerApplications.filter((a) => a.status === "PAID").reduce((n, a) => n + a.amountKobo, 0);
  const partnerPending = event.partnerApplications.filter((a) => a.status === "PENDING").length;

  return (
    <main className="min-h-screen bg-slate-50 py-2 sm:py-6">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <Link
          href="/dashboard"
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>

        {/*
          Event actions.
          Phones: an even two-column grid so the buttons line up instead of wrapping unevenly
          (before, "Delete" ended up alone on its own line). When there is an odd number of
          buttons the last one spans both columns so the grid never has a gap.
          sm and up: the original single row of buttons.
        */}
        <div className="grid grid-cols-2 gap-2 [&>*:last-child:nth-child(odd)]:col-span-2 sm:flex sm:flex-wrap sm:items-start sm:gap-3">
          {event.status === "PUBLISHED" && (
            <Link
              href={`/events/${event.slug}`}
              target="_blank"
              data-press
              className={cn(buttonVariants({ variant: "secondary" }), "w-full gap-2 sm:w-auto")}
            >
<ExternalLink className="h-4 w-4" />
                View public page
</Link>
          )}
          <Link
            href={`/organizer/events/${event.id}/edit`}
            data-press
            className={cn(buttonVariants({ variant: "secondary" }), "w-full gap-2 sm:w-auto")}
          >
<Pencil className="h-4 w-4" />
              Edit
</Link>
          <PublishButton eventId={event.id} status={event.status} />
          <DeleteButton eventId={event.id} />
        </div>
      </div>

      {(created === "true" || updated === "true") && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {created === "true"
            ? "Event created as a draft. Publish it when you're ready for people to register."
            : "✅ Changes saved."}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {event.coverImage && <img src={event.coverImage} alt="" className="h-48 w-full object-cover sm:h-64 md:h-80" />}

        <div className="px-4 py-6 sm:py-8 md:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`rounded-md px-3 py-1 text-xs font-semibold ${STATUS_STYLES[event.status] ?? ""}`}>
              {event.status}
            </span>
            {event.schoolName && (
              <span className="rounded-md bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700">
                {details.hostLabel}: {event.schoolName}
              </span>
            )}
          </div>

          {/* break-words: a long title or a pasted link in the description wraps instead of overflowing. */}
          <h1 className="mt-4 break-words text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl md:text-4xl">{event.title}</h1>
          {event.description && (
            <p className="mt-4 whitespace-pre-line break-words text-[15px] leading-7 text-slate-600 sm:text-base">{event.description}</p>
          )}

          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Stat icon={<Ticket className="h-5 w-5" />} label="Sold / capacity" value={`${totalSold} / ${totalTickets}`} tone="bg-violet-100 text-violet-700" />
            <Stat icon={<Users className="h-5 w-5" />} label="Registrations" value={attendeeCount} tone="bg-sky-100 text-sky-700" />
            <Stat icon={<CheckCircle2 className="h-5 w-5" />} label="Checked in" value={checkedIn} tone="bg-emerald-100 text-emerald-700" />
            <Stat icon={<Wallet className="h-5 w-5" />} label="Gross revenue" value={formatNaira(totalRevenue).replace("Free", "₦0")} tone="bg-amber-100 text-amber-700" />
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 break-words rounded-2xl bg-slate-50 p-4 sm:grid-cols-3 sm:p-5">
            <div>
              <div className="flex items-center gap-2 text-slate-400">
                <MapPin className="h-4 w-4" />
                <p className="text-xs">{details.venueLabel}</p>
              </div>
              <p className="mt-2 font-medium text-slate-900">{event.venue || "Not specified"}</p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-400">
                <Calendar className="h-4 w-4" />
                <p className="text-xs">Starts</p>
              </div>
              <p className="mt-2 font-medium text-slate-900">{formatDateTime(event.startsAt)}</p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-400">
                <Calendar className="h-4 w-4" />
                <p className="text-xs">Ends</p>
              </div>
              <p className="mt-2 font-medium text-slate-900">{event.endsAt ? formatDateTime(event.endsAt) : "Not specified"}</p>
            </div>
            {details.extras.map((x) => (
              <div key={x.id}>
                <p className="text-xs text-slate-400">{x.label}</p>
                <p className="mt-2 font-medium text-slate-900">{x.value}</p>
              </div>
            ))}
          </div>

          {/* Sections */}
          <div className="mt-12 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">Sections & tickets</h2>
                <p className="mt-1 text-sm text-slate-500">Inventory, sales and pricing.</p>
              </div>
              <Link
                href={`/organizer/events/${event.id}/scanner`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 sm:w-auto"
              >
                <QrCode className="h-5 w-5" />
                Scan tickets
              </Link>
            </div>

            {event.sections.map((section) => (
              <div key={section.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 sm:p-5">
                <h3 className="break-words text-lg font-semibold text-slate-900 sm:text-xl">{section.title}</h3>
                {section.description && <p className="mt-1 text-sm text-slate-600">{section.description}</p>}

                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {section.ticketTypes.map((ticket) => {
                    const unlimited = isUnlimitedQuantity(ticket.quantity);
                    const pct = unlimited || !ticket.quantity ? 0 : Math.round((ticket.quantitySold / ticket.quantity) * 100);
                    return (
                      <div key={ticket.id} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                        <div className="flex items-start justify-between gap-3 sm:gap-4">
                          {/* min-w-0 lets the ticket name wrap; the price pill keeps its size (shrink-0). */}
                          <div className="min-w-0">
                            <h4 className="break-words text-base font-semibold text-slate-900 sm:text-lg">{ticket.title}</h4>
                            {ticket.description && <p className="mt-1 break-words text-sm text-slate-500">{ticket.description}</p>}
                          </div>
                          <div className="shrink-0 whitespace-nowrap rounded-[10px] bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-700">
                            {formatNaira(ticket.priceKobo)}
                          </div>
                        </div>

                        <div className="mt-4">
                          <div className="flex justify-between text-xs text-slate-500">
                            <span>{ticket.quantitySold} sold</span>
                            <span>{unlimited ? "Unlimited" : `${ticket.quantity - ticket.quantitySold} left`}</span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-violet-500" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="mt-2 text-xs text-slate-400">
                            Max per buyer: {ticket.maxPerBuyer || "No limit"}
                          </p>
                        </div>

                        {ticket.perks.length > 0 && (
                          <div className="mt-4 flex flex-wrap gap-2">
                            {ticket.perks.map((perk) => (
                              <span key={perk} className="rounded-md bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700">
                                {perk}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {event.partnerPackages.length > 0 && (
            <div className="mt-12">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">Partners & exhibitors</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {event.partnerApplications.length === 0
                      ? "No applications yet. Share your event link with #partner at the end to send businesses straight to your packages."
                      : `${formatNaira(partnerRevenue).replace("Free", "₦0")} confirmed · ${partnerPending} awaiting your review`}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {event.partnerPackages.map((p) => (
                  <div key={p.id} className="min-w-0 break-words rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                    <p className="font-medium text-slate-900">{p.title}</p>
                    <p className="text-xs text-slate-500">
                      {p.quantityTaken}
                      {p.quantity != null ? ` / ${p.quantity}` : ""} {hasUnits(p) ? unitNoun(p) : "booked"} taken
                    </p>
                  </div>
                ))}
              </div>

              {partnerApps.length > 0 && (
                <div className="mt-4">
                  <PartnerApplicationsManager applications={partnerApps} />
                </div>
              )}
            </div>
          )}

          {/* Registrations */}
          <div className="mt-12">
            <AttendeesTable
              eventId={event.id}
              rows={attendees.rows}
              fields={attendees.fields}
              ticketTypes={ticketTypes.map((t) => ({ id: t.id, title: t.title }))}
              total={attendeeCount}
              nameLabel={details.nameLabel}
              emailLabel={details.emailLabel}
            />
          </div>
        </div>
      </div>
    </main>
  );
}

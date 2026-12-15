"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ImagePlus, Loader2, Plus, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { CreatableSelect } from "@/components/ui/creatable-select";
import { CATEGORY_PRESETS, CITY_PRESETS } from "@/lib/alerts/options";
import { SectionEditor, emptyTicketType, type SectionDraft } from "./SectionEditor";
import { confirmRemoveSold } from "./TicketTypeEditor";
import { RegistrationFormBuilder, type RegistrationFieldDraft } from "./RegistrationFormBuilder";
import { EventDetailsEditor } from "./EventDetailsEditor";
import { PartnerPackagesEditor, type PartnerPackageDraft } from "./PartnerPackagesEditor";
import type { PartnerCategory, PricingModel } from "@/lib/partners";
import type { TicketTemplate } from "@/components/events/TicketTemplatePicker";

import { createEvent, updateEvent } from "@/lib/actions/events";
import { createEventSchema } from "@/lib/validations/event";
import { formatZodIssue } from "@/lib/errors";
import { normalizeOptions, parseEventDetails, FIELD_TYPES, type EventDetails, type FieldType } from "@/lib/event-details";
import { toDateTimeLocal } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { uploadEventCover } from "@/lib/supabase/storage";
import { useSubmitLock } from "@/lib/use-submit-lock";
import { useRenderedUserId } from "@/components/auth/AccountGuard";

// Shape of the event the edit page passes in (Prisma row + relations).
export const FEE_OPTIONS: { value: EventDetails["feesPaidBy"]; label: string; hint: string }[] = [
  { value: "organizer", label: "I'll cover them", hint: "Buyers pay the ticket price. Fees come out of your payout." },
  { value: "buyer", label: "Buyer pays", hint: "A booking fee is added at checkout. You get the full ticket price." },
];

const HERO_EFFECTS: { value: EventDetails["heroEffect"]; label: string; hint: string }[] = [
  { value: "float", label: "Floating", hint: "Shapes drift around" },
  { value: "confetti", label: "Confetti", hint: "Confetti keeps falling" },
  { value: "orbit", label: "Orbit", hint: "Lights circle the flyer" },
  { value: "still", label: "Still", hint: "No motion" },
];

interface EventFormInitialData {
  id: string;
  title: string;
  description: string | null;
  venue: string | null;
  schoolName: string | null;
  coverImage: string | null;
  startsAt: Date | string;
  endsAt: Date | string | null;
  details: unknown;
  sections: {
    id: string;
    title: string;
    description: string | null;
    ticketTypes: {
      id: string;
      title: string;
      description: string | null;
      priceKobo: number;
      quantity: number;
      quantitySold: number;
      maxPerBuyer: number | null;
      perks: string[];
      ticketTemplateId: string | null;
      templateCustomization: unknown;
    }[];
  }[];
  partnerPackages?: {
    id: string;
    category: string;
    title: string;
    description: string | null;
    benefits: string[];
    pricingModel: string;
    priceKobo: number;
    unitLabel: string | null;
    minUnits: number;
    maxUnits: number | null;
    quantity: number | null;
    quantityTaken: number;
    requiresApproval: boolean;
    highlight: boolean;
    logoOnTicket: boolean;
    showOnEventPage: boolean;
  }[];
  registrationFields: {
    id: string;
    label: string;
    type: string;
    placeholder: string | null;
    required: boolean | null;
    options: unknown;
  }[];
}

interface EventFormProps {
  initialData?: EventFormInitialData;
  plan?: string;
  templates: TicketTemplate[];
}

const MAX_COVER_BYTES = 5 * 1024 * 1024;

function sectionsFromInitialData(initialData?: EventFormInitialData): SectionDraft[] | null {
  if (!initialData?.sections?.length) return null;

  return initialData.sections.map((section) => ({
    id: section.id,
    title: section.title,
    description: section.description || "",
    ticketTypes: section.ticketTypes.map((tt) => ({
      id: tt.id,
      title: tt.title,
      description: tt.description || "",
      price: String(tt.priceKobo / 100),
      quantity: String(tt.quantity),
      maxPerBuyer: tt.maxPerBuyer != null ? String(tt.maxPerBuyer) : "",
      perksText: tt.perks.join(", "),
      quantitySold: tt.quantitySold,
      ticketTemplateId: tt.ticketTemplateId,
      templateCustomization: (tt.templateCustomization as SectionDraft["ticketTypes"][number]["templateCustomization"]) ?? null,
    })),
  }));
}

function registrationFieldsFromInitialData(initialData?: EventFormInitialData): RegistrationFieldDraft[] {
  return (initialData?.registrationFields ?? []).map((field) => ({
    id: field.id,
    label: field.label,
    type: ((FIELD_TYPES as readonly string[]).includes(field.type) ? field.type : "text") as FieldType,
    placeholder: field.placeholder || "",
    required: field.required ?? false,
    options: normalizeOptions(field.options),
  }));
}

function packagesFromInitialData(initialData?: EventFormInitialData): PartnerPackageDraft[] {
  return (initialData?.partnerPackages ?? []).map((p) => ({
    id: p.id,
    category: p.category as PartnerCategory,
    title: p.title,
    description: p.description ?? "",
    benefits: p.benefits,
    pricingModel: p.pricingModel as PricingModel,
    price: p.priceKobo ? String(p.priceKobo / 100) : "",
    unitLabel: p.unitLabel ?? "",
    minUnits: String(p.minUnits),
    maxUnits: p.maxUnits ? String(p.maxUnits) : "",
    quantity: p.quantity ? String(p.quantity) : "",
    requiresApproval: p.requiresApproval,
    highlight: p.highlight,
    logoOnTicket: p.logoOnTicket,
    showOnEventPage: p.showOnEventPage,
    quantityTaken: p.quantityTaken,
  }));
}

function emptySection(): SectionDraft {
  return { id: crypto.randomUUID(), title: "", description: "", ticketTypes: [emptyTicketType()] };
}

export function EventForm({ initialData, plan = "FREE", templates }: EventFormProps) {
  const router = useRouter();
  const isEdit = !!initialData;

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [venue, setVenue] = useState(initialData?.venue ?? "");
  const [schoolName, setSchoolName] = useState(initialData?.schoolName ?? "");
  // Filled after mount: the server renders in UTC, the browser in local time,
  // so computing these during SSR would hydrate the inputs with the wrong hour.
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [details, setDetails] = useState<EventDetails>(() => parseEventDetails(initialData?.details));

  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState(initialData?.coverImage ?? "");
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  const [sections, setSections] = useState<SectionDraft[]>(() => sectionsFromInitialData(initialData) ?? [emptySection()]);
  const [registrationFields, setRegistrationFields] = useState<RegistrationFieldDraft[]>(() =>
    registrationFieldsFromInitialData(initialData)
  );

  const [partnerPackages, setPartnerPackages] = useState<PartnerPackageDraft[]>(() => packagesFromInitialData(initialData));

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setStartsAt(toDateTimeLocal(initialData?.startsAt));
    setEndsAt(toDateTimeLocal(initialData?.endsAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warn before leaving with unsaved changes so a stray back-swipe doesn't wipe a half-built event.
  useEffect(() => {
    if (!dirty || submitting) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, submitting]);

  useEffect(() => {
    if (!coverFile) return setCoverPreview(null);
    const url = URL.createObjectURL(coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  const previewDate = useMemo(() => {
    if (!startsAt) return "";
    const d = new Date(startsAt);
    return Number.isNaN(d.getTime())
      ? ""
      : `${d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  }, [startsAt]);

  function updateSection(id: string, patch: Partial<SectionDraft>) {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function moveSection(from: number, to: number) {
    if (to < 0 || to >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function showError(message: string) {
    setError(message);
    requestAnimationFrame(() => errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  function buildPayload(cover: string) {
    return {
      title,
      description,
      venue,
      schoolName,
      coverImageUrl: cover,
      // datetime-local has no timezone; convert in the browser so the
      // organizer's local time is what gets stored.
      startsAt: startsAt ? new Date(startsAt).toISOString() : "",
      endsAt: endsAt ? new Date(endsAt).toISOString() : undefined,
      details: {
        ...details,
        extras: details.extras.filter((x) => x.label.trim() || x.value.trim()),
      },
      partnerPackages: partnerPackages.map((p) => ({
        id: p.id,
        category: p.category,
        title: p.title,
        description: p.description,
        benefits: p.benefits.map((b) => b.trim()).filter(Boolean),
        pricingModel: p.pricingModel,
        price: p.price.trim() === "" ? 0 : Number(p.price),
        unitLabel: p.unitLabel,
        minUnits: p.minUnits.trim() === "" ? 1 : Number(p.minUnits),
        maxUnits: p.maxUnits.trim() === "" ? undefined : Number(p.maxUnits),
        quantity: p.quantity.trim() === "" ? undefined : Number(p.quantity),
        requiresApproval: p.requiresApproval,
        highlight: p.highlight,
        logoOnTicket: p.logoOnTicket,
        showOnEventPage: p.showOnEventPage,
      })),
      registrationFields: registrationFields.map(({ id, label, type, placeholder, required, options }) => ({
        id,
        label,
        type,
        placeholder,
        required,
        options,
      })),
      sections: sections.map((section) => ({
        id: section.id,
        title: section.title,
        description: section.description,
        ticketTypes: section.ticketTypes.map((ticket) => ({
          id: ticket.id,
          title: ticket.title,
          description: ticket.description,
          price: ticket.price.trim() === "" ? 0 : Number(ticket.price),
          quantity: ticket.quantity.trim() === "" ? NaN : Number(ticket.quantity),
          maxPerBuyer: ticket.maxPerBuyer.trim() === "" ? undefined : Number(ticket.maxPerBuyer),
          perks: ticket.perksText.split(",").map((x) => x.trim()).filter(Boolean),
          ticketTemplateId: ticket.ticketTemplateId,
          templateCustomization: ticket.templateCustomization,
        })),
      })),
    };
  }

  const lock = useSubmitLock();
  const renderedUserId = useRenderedUserId();
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void lock(submitImpl);
  }

  async function submitImpl() {
    setError(null);

    // Validate before uploading the cover so a typo doesn't cost an upload.
    const preflight = createEventSchema.safeParse(buildPayload(coverUrl || ""));
    if (!preflight.success) return showError(formatZodIssue(preflight.error.issues[0]));

    setSubmitting(true);
    try {
      let cover = coverUrl;
      if (coverFile) {
        const {
          data: { user },
        } = await createClient().auth.getUser();
        if (!user) throw new Error("Your session expired — please log in again.");
        try {
          cover = await uploadEventCover(coverFile, user.id);
        } catch (err) {
          throw new Error(
            err instanceof Error && /bucket/i.test(err.message)
              ? "Cover upload failed: the 'event-covers' storage bucket is missing in Supabase."
              : "Cover upload failed. Try a smaller image or remove it."
          );
        }
        setCoverUrl(cover);
        setCoverFile(null);
      }

      const payload = buildPayload(cover);
      // Sold ticket types no longer in the form were confirmed when removed.
      const keptIds = new Set(sections.flatMap((sec) => sec.ticketTypes.map((t) => t.id)));
      const soldRemovals = (initialData?.sections ?? [])
        .flatMap((sec) => sec.ticketTypes)
        .filter((t) => t.quantitySold > 0 && !keptIds.has(t.id))
        .map((t) => t.id);
      const result = isEdit
        ? await updateEvent(initialData.id, payload, soldRemovals)
        : await createEvent(payload, renderedUserId);

      if (!result.ok) {
        setSubmitting(false);
        return showError(result.error);
      }

      setDirty(false);
      router.push(`/organizer/events/${result.eventId}?${isEdit ? "updated" : "created"}=true`);
      router.refresh();
    } catch (err) {
      setSubmitting(false);
      showError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6"
      noValidate
      onChangeCapture={() => setDirty(true)}
      onDropCapture={() => setDirty(true)}
      onKeyDown={(e) => {
        // Enter in a text box (field label, option, headline…) shouldn't save the whole event.
        const el = e.target as HTMLElement;
        if (e.key === "Enter" && el.tagName === "INPUT" && (el as HTMLInputElement).type !== "submit") e.preventDefault();
      }}
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("button[type=button]")) setDirty(true);
      }}
    >
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
        <p className="text-xs font-semibold text-slate-400">Event details</p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="event-title">Event name</Label>
            <Input id="event-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Founders' Night 2026" />
          </div>

          <div>
            <Label htmlFor="starts-at">Starts at</Label>
            <Input id="starts-at" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </div>

          <div>
            <Label htmlFor="ends-at">Ends at <span className="font-normal text-slate-400">(optional)</span></Label>
            <Input id="ends-at" type="datetime-local" value={endsAt} min={startsAt || undefined} onChange={(e) => setEndsAt(e.target.value)} />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="event-description">Description</Label>
            <textarea
              id="event-description"
              rows={4}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's happening, who it's for, what to expect…"
              className="w-full rounded-xl border border-slate-100 bg-white px-4 py-3 text-sm text-ink-800 placeholder:text-slate-400 focus:border-violet-400"
            />
          </div>

          <div className="sm:col-span-2">
            <Label>Cover image</Label>
            <div className="flex flex-wrap items-center gap-3">
              {(coverPreview || coverUrl) && (
                <div className="relative">
                  <img src={coverPreview || coverUrl} alt="Cover preview" className="h-20 w-32 rounded-xl object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setCoverFile(null);
                      setCoverUrl("");
                    }}
                    className="absolute -right-2 -top-2 rounded-full bg-white p-1 shadow"
                    aria-label="Remove cover image"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
              <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-100 px-4 text-sm hover:border-violet-300">
                <ImagePlus size={16} />
                {coverFile ? coverFile.name : coverUrl ? "Replace image" : "Upload image"}
                <input
                  hidden
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    e.target.value = "";
                    if (!file) return;
                    if (!file.type.startsWith("image/")) return showError("The cover must be an image.");
                    if (file.size > MAX_COVER_BYTES) return showError("The cover image must be under 5 MB.");
                    setError(null);
                    setCoverFile(file);
                  }}
                />
              </label>
              <span className="text-xs text-slate-400">JPG or PNG, up to 5 MB. Flyers and posters show in full, any shape.</span>
            </div>
          </div>

          <div className="sm:col-span-2">
            <Label>Page animation</Label>
            <p className="-mt-1 mb-2 text-xs text-slate-500">Plays behind your flyer at the top of the event page.</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {HERO_EFFECTS.map((o) => {
                const active = details.heroEffect === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setDetails((d) => ({ ...d, heroEffect: o.value }))}
                    aria-pressed={active}
                    className={
                      "rounded-xl border px-3 py-2.5 text-left transition-colors " +
                      (active ? "border-violet-500 bg-violet-50" : "border-slate-200 hover:border-slate-300")
                    }
                  >
                    <span className={"block text-sm font-medium " + (active ? "text-violet-700" : "text-ink-800")}>{o.label}</span>
                    <span className="block text-[12px] leading-snug text-slate-500">{o.hint}</span>
                  </button>
                );
              })}
            </div>

            <Label className="mt-4">Floating tagline (optional)</Label>
            <Input
              value={details.heroTagline}
              maxLength={80}
              placeholder="e.g. The biggest night of the year"
              onChange={(e) => setDetails((d) => ({ ...d, heroTagline: e.target.value }))}
            />
          </div>

          {/* ------------------------------------------------------------
              NEW-EVENT ALERTS. City + kind decide who gets emailed when
              this event is first published (see lib/alerts/sender.ts).
              ------------------------------------------------------------ */}
          <div className="sm:col-span-2 rounded-xl border border-violet-100 bg-violet-50/40 p-4">
            <p className="text-sm font-medium text-ink-800">Tell people who follow events like this</p>
            <p className="mt-0.5 text-[13px] text-slate-500">
              People who signed up for alerts in this city or for this kind of event get one email when you publish.
            </p>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <Label>City</Label>
                <CreatableSelect
                  value={details.city}
                  onChange={(city) => setDetails((d) => ({ ...d, city }))}
                  options={CITY_PRESETS}
                  placeholder="Pick or type a city"
                />
              </div>
              <div>
                <Label>Kind of event</Label>
                <CreatableSelect
                  value={details.category}
                  onChange={(category) => setDetails((d) => ({ ...d, category }))}
                  options={CATEGORY_PRESETS}
                  placeholder="Pick or type a kind"
                />
              </div>
            </div>

            <label className="mt-3 flex cursor-pointer items-start justify-between gap-4">
              <span className="text-[13px] text-slate-600">
                Email alert subscribers when this event is published. Switch off for private or internal events.
              </span>
              <span className="relative mt-0.5 inline-flex shrink-0">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={details.announceToSubscribers}
                  onChange={(e) => setDetails((d) => ({ ...d, announceToSubscribers: e.target.checked }))}
                />
                <span className="h-6 w-10 rounded-full bg-slate-200 transition-colors peer-checked:bg-violet-500 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-500 peer-focus-visible:ring-offset-2" />
                <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-4" />
              </span>
            </label>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <p className="mb-3 text-xs font-semibold text-slate-400">Labels & extra info</p>
          <EventDetailsEditor
            details={details}
            onDetailsChange={(patch) => setDetails((d) => ({ ...d, ...patch }))}
            hostValue={schoolName}
            onHostValueChange={setSchoolName}
            venueValue={venue}
            onVenueValueChange={setVenue}
          />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-400">Sections & tickets</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => setSections((s) => [...s, emptySection()])}>
            <Plus size={14} /> Add section
          </Button>
        </div>

        <fieldset className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <legend className="sr-only">Who pays the fees</legend>
          <p className="text-sm font-medium text-ink-800">Who pays the fees?</p>
          <p className="mt-0.5 text-[13px] text-slate-500">
            Covers the DOMN9 fee and Paystack&apos;s card fee on paid tickets.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {FEE_OPTIONS.map((o) => {
              const active = details.feesPaidBy === o.value;
              return (
                <label
                  key={o.value}
                  className={
                    "flex cursor-pointer gap-3 rounded-lg border px-3 py-2.5 transition-colors " +
                    (active ? "border-violet-500 bg-violet-50" : "border-slate-200 hover:border-slate-300")
                  }
                >
                  <input
                    type="radio"
                    name="feesPaidBy"
                    value={o.value}
                    checked={active}
                    onChange={() => setDetails((d) => ({ ...d, feesPaidBy: o.value }))}
                    className="mt-1 h-4 w-4 accent-violet-600"
                  />
                  <span>
                    <span className={"block text-sm font-medium " + (active ? "text-violet-700" : "text-ink-800")}>{o.label}</span>
                    <span className="block text-[12px] leading-snug text-slate-500">{o.hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3.5 transition-colors hover:border-slate-300">
          <span>
            <span className="block text-sm font-medium text-ink-800">Show tickets left to buyers</span>
            <span className="mt-0.5 block text-[13px] text-slate-500">
              Buyers see how many tickets remain, e.g. &ldquo;Only 8 left&rdquo;. &ldquo;Sold out&rdquo; always shows.
            </span>
          </span>
          <span className="relative mt-0.5 inline-flex shrink-0">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={details.showRemaining}
              onChange={(e) => setDetails((d) => ({ ...d, showRemaining: e.target.checked }))}
            />
            <span className="h-6 w-10 rounded-full bg-slate-200 transition-colors peer-checked:bg-violet-500 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-500 peer-focus-visible:ring-offset-2" />
            <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-4" />
          </span>
        </label>

        {/* One registration per email: stops the same email registering
            twice for this event, across every ticket type. On by default. */}
        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3.5 transition-colors hover:border-slate-300">
          <span>
            <span className="block text-sm font-medium text-ink-800">One registration per email</span>
            <span className="mt-0.5 block text-[13px] text-slate-500">
              Each email can register for this event only once, across all ticket types. One order can still hold
              several tickets.
            </span>
          </span>
          <span className="relative mt-0.5 inline-flex shrink-0">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={details.oneRegistrationPerEmail}
              onChange={(e) => setDetails((d) => ({ ...d, oneRegistrationPerEmail: e.target.checked }))}
            />
            <span className="h-6 w-10 rounded-full bg-slate-200 transition-colors peer-checked:bg-violet-500 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-500 peer-focus-visible:ring-offset-2" />
            <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-4" />
          </span>
        </label>

        {sections.map((section, index) => (
          <SectionEditor
            key={section.id}
            section={section}
            index={index}
            count={sections.length}
            onMove={moveSection}
            eventTitle={title}
            eventDate={previewDate}
            venue={venue}
            details={details}
            templates={templates}
            plan={plan}
            registrationFields={registrationFields}
            onChange={(patch) => updateSection(section.id, patch)}
            onRemove={() => {
              const sold = section.ticketTypes.reduce((n, t) => n + t.quantitySold, 0);
              if (confirmRemoveSold(section.title || "this section", sold)) {
                setSections((s) => s.filter((x) => x.id !== section.id));
              }
            }}
            removable={sections.length > 1}
          />
        ))}
      </div>

      <RegistrationFormBuilder
        fields={registrationFields}
        onChange={setRegistrationFields}
        nameLabel={details.nameLabel}
        emailLabel={details.emailLabel}
        onLabelsChange={(patch) => setDetails((d) => ({ ...d, ...patch }))}
      />

      <PartnerPackagesEditor
        packages={partnerPackages}
        onChange={setPartnerPackages}
        tabLabel={details.partnerTabLabel}
        onTabLabelChange={(partnerTabLabel) => setDetails((d) => ({ ...d, partnerTabLabel }))}
      />

      {error && (
        <div ref={errorRef} role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          {error}
        </div>
      )}

      <div className="sticky bottom-4 z-10 flex justify-end">
        <Button type="submit" size="lg" disabled={submitting} className="w-full shadow-float sm:w-auto">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Saving…" : isEdit ? "Save changes" : "Create event"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { cn } from "@/lib/utils";
import { PhotoField } from "./PhotoField";
import { useState } from "react";
import {
  groupLinkedOptions,
  LINK_OTHER,
  LINK_SEP,
  linkedLevelNames,
  linkedOtherSetup,
  linkedOtherText,
  type RegistrationFieldDef,
} from "@/lib/event-details";

const inputClass =
  "h-11 w-full rounded-[10px] border border-slate-200 bg-white px-3.5 text-sm text-ink-800 placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-500/10";

function FieldShell({
  id,
  label,
  required,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export interface RegistrationFieldsProps {
  nameLabel: string;
  emailLabel: string;
  name: string;
  email: string;
  onNameChange: (v: string) => void;
  onEmailChange: (v: string) => void;
  fields: RegistrationFieldDef[];
  answers: Record<string, string>;
  onAnswerChange: (fieldId: string, value: string) => void;
  errors?: Record<string, string>;
  idPrefix?: string;
  /** Builder preview: photo fields pick a local file instead of uploading. */
  previewOnly?: boolean;
}

/**
 * Renders the organizer-defined checkout form. Used by the real checkout
 * modal and by the builder's live preview, so what organizers see is exactly
 * what attendees get.
 */
export function RegistrationFields({
  nameLabel,
  emailLabel,
  name,
  email,
  onNameChange,
  onEmailChange,
  fields,
  answers,
  onAnswerChange,
  errors = {},
  idPrefix = "reg",
  previewOnly = false,
}: RegistrationFieldsProps) {
  const errorClass = (key: string) => (errors[key] ? "border-red-400 focus:border-red-500 focus:ring-red-500/10" : "");

  return (
    <div className="space-y-4">
      <FieldShell id={`${idPrefix}-name`} label={nameLabel} required error={errors.__name}>
        <input
          id={`${idPrefix}-name`}
          className={cn(inputClass, errorClass("__name"))}
          autoComplete="name"
          value={name}
          aria-invalid={!!errors.__name}
          onChange={(e) => onNameChange(e.target.value)}
        />
      </FieldShell>

      <FieldShell id={`${idPrefix}-email`} label={emailLabel} required error={errors.__email}>
        <input
          id={`${idPrefix}-email`}
          type="email"
          inputMode="email"
          autoComplete="email"
          className={cn(inputClass, errorClass("__email"))}
          placeholder="you@example.com"
          value={email}
          aria-invalid={!!errors.__email}
          onChange={(e) => onEmailChange(e.target.value)}
        />
      </FieldShell>

      {fields.map((field) => {
        const id = `${idPrefix}-${field.id}`;
        const value = answers[field.id] ?? "";
        const common = {
          id,
          "aria-invalid": !!errors[field.id],
          "aria-describedby": errors[field.id] ? `${id}-error` : undefined,
        };

        let control: React.ReactNode;

        switch (field.type) {
          case "textarea":
            control = (
              <textarea
                {...common}
                rows={3}
                className={cn(inputClass, "h-auto py-3", errorClass(field.id))}
                placeholder={field.placeholder ?? undefined}
                value={value}
                onChange={(e) => onAnswerChange(field.id, e.target.value)}
              />
            );
            break;

          case "select":
            control = (
              <select
                {...common}
                className={cn(inputClass, errorClass(field.id))}
                value={value}
                onChange={(e) => onAnswerChange(field.id, e.target.value)}
              >
                <option value="">{field.placeholder || "Select…"}</option>
                {field.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            );
            break;

          case "linked":
            control = (
              <LinkedSelect
                id={id}
                field={field}
                value={value}
                invalid={!!errors[field.id]}
                className={cn(inputClass, errorClass(field.id))}
                onChange={(v) => onAnswerChange(field.id, v)}
              />
            );
            break;

          case "radio":
            control = (
              <div role="radiogroup" className="flex flex-wrap gap-2" {...common}>
                {field.options.map((opt) => (
                  <label
                    key={opt}
                    className={cn(
                      "flex min-h-[44px] cursor-pointer items-center rounded-[10px] border px-4 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-violet-500",
                      value === opt
                        ? "border-violet-500 bg-violet-50 text-violet-700"
                        : "border-slate-200 text-slate-600 hover:border-slate-300"
                    )}
                  >
                    <input
                      type="radio"
                      className="sr-only"
                      name={id}
                      value={opt}
                      checked={value === opt}
                      onChange={() => onAnswerChange(field.id, opt)}
                    />
                    {opt}
                  </label>
                ))}
              </div>
            );
            break;

          case "checkbox": {
            const picked = value ? value.split(",").map((s) => s.trim()).filter(Boolean) : [];
            control = (
              <div className="flex flex-wrap gap-2" {...common}>
                {field.options.map((opt) => {
                  const on = picked.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={cn(
                        "flex min-h-[44px] cursor-pointer items-center rounded-[10px] border px-4 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-violet-500",
                        on ? "border-violet-500 bg-violet-50 text-violet-700" : "border-slate-200 text-slate-600 hover:border-slate-300"
                      )}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={() =>
                          onAnswerChange(field.id, (on ? picked.filter((p) => p !== opt) : [...picked, opt]).join(", "))
                        }
                      />
                      
                      {opt}
                    </label>
                  );
                })}
              </div>
            );
            break;
          }

          case "photo":
            control = (
              <PhotoField
                id={id}
                value={value}
                hint={field.placeholder}
                invalid={!!errors[field.id]}
                previewOnly={previewOnly}
                onChange={(url) => onAnswerChange(field.id, url)}
              />
            );
            break;

          default:
            control = (
              <input
                {...common}
                type={field.type === "phone" ? "tel" : field.type}
                inputMode={field.type === "number" ? "decimal" : field.type === "phone" ? "tel" : undefined}
                className={cn(inputClass, errorClass(field.id))}
                placeholder={field.placeholder ?? undefined}
                value={value}
                onChange={(e) => onAnswerChange(field.id, e.target.value)}
              />
            );
        }

        return (
          <FieldShell key={field.id} id={id} label={field.label} required={field.required} error={errors[field.id]}>
            {control}
          </FieldShell>
        );
      })}
    </div>
  );
}

/**
 * Two dropdowns: pick a group (e.g. zone), then one of its options (e.g. parish).
 *
 * The "Other" group is special (see linkedOtherSetup in lib/event-details):
 *   - with ONE "Other" line, picking Other shows a text box straight away;
 *   - with SEVERAL, picking Other shows those options in the second dropdown,
 *     plus a "not listed" choice that swaps the dropdown for a text box.
 * Every "Other" answer is stored as "Other / <picked or typed text>".
 */
function LinkedSelect({
  id,
  field,
  value,
  invalid,
  className,
  onChange,
}: {
  id: string;
  field: RegistrationFieldDef;
  value: string;
  invalid: boolean;
  className: string;
  onChange: (value: string) => void;
}) {
  const groups = groupLinkedOptions(field.options);
  const [first, second] = linkedLevelNames(field.placeholder);
  const other = linkedOtherSetup(field.options);
  const otherText = linkedOtherText(field.options, value);

  // Is the current answer one of the listed "Other" picks (e.g. Freedom's Ark)?
  const isOtherPick = otherText !== null && !!other?.picks.some((p) => p.value === value);

  // Which group the current answer belongs to ("" when nothing picked yet).
  const fromValue =
    otherText !== null ? LINK_OTHER : groups.find((g) => g.items.some((i) => i.value === value))?.group ?? "";
  const [group, setGroup] = useState(fromValue);
  const picked = fromValue || group;
  const current = groups.find((g) => g.group === picked);

  // "Type my own" mode inside the Other group. Starts on when the saved answer
  // is typed text (not a listed pick), and stays on while they type, so the
  // box doesn't jump back to the dropdown if the text happens to match a pick.
  const [typingOwn, setTypingOwn] = useState(otherText !== null && !isOtherPick);

  const inOther = picked === LINK_OTHER && !!other;
  // Single-line setup: Other always means "type it". Multi-line: only after
  // they choose the "not listed" option.
  const typing = inOther && (other!.singleLine || typingOwn);

  // Sentinel value for the "not listed" choice in the second dropdown. It is
  // never saved: choosing it clears the answer and opens the text box.
  const TYPE_OWN = "__type_own__";

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {/* First dropdown: the group (zone). */}
      <select
        id={id}
        aria-label={first}
        aria-invalid={invalid}
        className={className}
        value={picked}
        onChange={(e) => {
          setGroup(e.target.value);
          setTypingOwn(false);
          onChange(""); // a new group clears the old pick
        }}
      >
        <option value="">Select {first.toLowerCase()}…</option>
        {groups.map((g) => (
          <option key={g.group} value={g.group}>
            {g.group}
          </option>
        ))}
      </select>

      {typing ? (
        /* Text box: they type their own answer. */
        <div className="flex gap-2">
          <input
            aria-label={second}
            aria-invalid={invalid}
            className={className}
            value={otherText ?? ""}
            maxLength={120}
            autoFocus
            placeholder={`Type your ${second.toLowerCase()}`}
            onChange={(e) => onChange(e.target.value ? `${LINK_OTHER}${LINK_SEP}${e.target.value}` : "")}
          />
          {/* Multi-line setup only: a way back to the list of picks. */}
          {!other!.singleLine && (
            <button
              type="button"
              className="shrink-0 rounded-[10px] border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:border-slate-300"
              onClick={() => {
                setTypingOwn(false);
                onChange("");
              }}
            >
              List
            </button>
          )}
        </div>
      ) : inOther ? (
        /* Second dropdown for "Other": its listed picks + "not listed". */
        <select
          aria-label={second}
          aria-invalid={invalid}
          className={className}
          value={isOtherPick ? value : ""}
          onChange={(e) => {
            if (e.target.value === TYPE_OWN) {
              setTypingOwn(true);
              onChange("");
            } else {
              onChange(e.target.value);
            }
          }}
        >
          <option value="">{`Select ${second.toLowerCase()}…`}</option>
          {other!.picks.map((i) => (
            <option key={i.value} value={i.value}>
              {i.label}
            </option>
          ))}
          <option value={TYPE_OWN}>{other!.typeOwnLabel}</option>
        </select>
      ) : (
        /* Second dropdown for every other group. */
        <select
          aria-label={second}
          aria-invalid={invalid}
          className={className}
          value={value}
          disabled={!current}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">{current ? `Select ${second.toLowerCase()}…` : `Choose a ${first.toLowerCase()} first`}</option>
          {current?.items.map((i) => (
            <option key={i.value} value={i.value}>
              {i.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

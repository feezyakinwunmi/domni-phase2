"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { MailCheck } from "lucide-react";
import { signUp, resendConfirmation, type ActionState } from "../actions";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { FormNotice } from "@/components/auth/FormNotice";
import { cn } from "@/lib/utils";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" loading={pending}>
      {pending ? "Creating account" : "Create account"}
    </Button>
  );
}

const ROLES = [
  { value: "ORGANIZER", label: "I organize events" },
  { value: "ATTENDEE", label: "I attend events" },
] as const;

export default function SignupPage() {
  const [state, formAction] = useActionState(signUp, null);
  const [role, setRole] = useState<"ATTENDEE" | "ORGANIZER">("ORGANIZER");
  const [resent, setResent] = useState<ActionState>(null);
  const [resending, startResend] = useTransition();

  if (state?.success) {
    const email = state.success;
    return (
      <div>
        <MailCheck className="h-8 w-8 text-violet-500" strokeWidth={1.5} />
        <h1 className="mt-5 font-display text-[28px] font-medium tracking-[-0.01em] text-ink-800">Check your email</h1>
        <p className="mt-3 text-[15px] leading-6 text-slate-500">
          We sent a confirmation link to <span className="font-medium text-ink-800">{email}</span>. Open it on this
          device to finish creating your account. It can take a minute to arrive, so check spam too.
        </p>
        <div className="mt-6 space-y-3">
          {resent?.success && <FormNotice tone="success">{resent.success}</FormNotice>}
          {resent?.error && <FormNotice tone="error">{resent.error}</FormNotice>}
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            loading={resending}
            onClick={() => startResend(async () => setResent(await resendConfirmation(email)))}
          >
            Resend email
          </Button>
          <Link href="/login" className="block py-2 text-center text-sm font-medium text-violet-600 hover:text-violet-700">
            Back to log in
          </Link>
        </div>
      </div>
    );
  }

  const v = state?.values;

  return (
    <div>
      <h1 className="font-display text-[28px] font-medium tracking-[-0.01em] text-ink-800">Create your account</h1>
      <p className="mt-2 text-[15px] text-slate-500">Free to start. Your first event can be live today.</p>

      <form action={formAction} className="mt-8 space-y-5">
        <fieldset>
          <legend className="sr-only">How will you use DOMNINE?</legend>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {ROLES.map((r) => (
              <label
                key={r.value}
                className={cn(
                  "flex h-10 cursor-pointer items-center justify-center rounded-lg text-sm transition-colors",
                  role === r.value ? "bg-white font-medium text-ink-800 shadow-soft" : "text-slate-500 hover:text-ink-800"
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={r.value}
                  checked={role === r.value}
                  onChange={() => setRole(r.value)}
                  className="sr-only"
                />
                {r.label}
              </label>
            ))}
          </div>
        </fieldset>

        {state?.error && (
          <FormNotice tone="error">
            {state.error}
            {state.error.includes("already exists") && (
              <Link href="/login" className="mt-1 block font-medium underline underline-offset-2">
                Go to log in
              </Link>
            )}
          </FormNotice>
        )}

        <div>
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            name="fullName"
            autoComplete="name"
            placeholder="Ada Nwosu"
            defaultValue={v?.fullName ?? ""}
            key={`n-${v?.fullName ?? ""}`}
            required
          />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            defaultValue={v?.email ?? ""}
            key={`e-${v?.email ?? ""}`}
            required
          />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} required />
          <p className="mt-1.5 text-[13px] text-slate-500">At least 8 characters</p>
        </div>

        <SubmitButton />
      </form>

      <p className="mt-8 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-violet-600 hover:text-violet-700">
          Log in
        </Link>
      </p>
    </div>
  );
}

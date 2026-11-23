"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { MailCheck } from "lucide-react";
import { requestPasswordReset } from "../actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { FormNotice } from "@/components/auth/FormNotice";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" loading={pending}>
      {pending ? "Sending" : "Send reset link"}
    </Button>
  );
}

export default function ForgotPasswordPage() {
  const [state, formAction] = useActionState(requestPasswordReset, null);

  if (state?.success) {
    return (
      <div>
        <MailCheck className="h-8 w-8 text-violet-500" strokeWidth={1.5} />
        <h1 className="mt-5 font-display text-[28px] font-medium tracking-[-0.01em] text-ink-800">Check your email</h1>
        <p className="mt-3 text-[15px] leading-6 text-slate-500">
          If <span className="font-medium text-ink-800">{state.success}</span> has an account, a reset link is on its way.
          The link works once and expires after an hour.
        </p>
        <Link href="/login" className="mt-6 inline-block py-2 text-sm font-medium text-violet-600 hover:text-violet-700">
          Back to log in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display text-[28px] font-medium tracking-[-0.01em] text-ink-800">Reset your password</h1>
      <p className="mt-2 text-[15px] text-slate-500">We&apos;ll email you a link to choose a new one.</p>

      <form action={formAction} className="mt-8 space-y-5">
        {state?.error && <FormNotice tone="error">{state.error}</FormNotice>}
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
            defaultValue={state?.values?.email ?? ""}
            required
          />
        </div>
        <SubmitButton />
      </form>

      <p className="mt-8 text-center text-sm text-slate-500">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-violet-600 hover:text-violet-700">
          Log in
        </Link>
      </p>
    </div>
  );
}

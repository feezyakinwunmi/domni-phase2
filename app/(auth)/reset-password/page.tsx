"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { resetPassword } from "../actions";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { FormNotice } from "@/components/auth/FormNotice";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" loading={pending}>
      {pending ? "Saving" : "Save new password"}
    </Button>
  );
}

export default function ResetPasswordPage() {
  const [state, formAction] = useActionState(resetPassword, null);
  const expired = state?.error?.includes("expired");

  return (
    <div>
      <h1 className="font-display text-[28px] font-medium tracking-[-0.01em] text-ink-800">Choose a new password</h1>
      <p className="mt-2 text-[15px] text-slate-500">You&apos;ll log in with it straight after.</p>

      <form action={formAction} className="mt-8 space-y-5">
        {state?.error && (
          <FormNotice tone="error">
            {state.error}
            {expired && (
              <Link href="/forgot-password" className="mt-1 block font-medium underline underline-offset-2">
                Request a new link
              </Link>
            )}
          </FormNotice>
        )}
        <div>
          <Label htmlFor="password">New password</Label>
          <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} required />
          <p className="mt-1.5 text-[13px] text-slate-500">At least 8 characters</p>
        </div>
        <div>
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" required />
        </div>
        <SubmitButton />
      </form>
    </div>
  );
}

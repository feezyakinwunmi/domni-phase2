"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { login, resendConfirmation, type ActionState } from "../actions";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { FormNotice } from "@/components/auth/FormNotice";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" loading={pending}>
      {pending ? "Logging in" : "Log in"}
    </Button>
  );
}

export function LoginForm({
  next,
  notice,
}: {
  next: string;
  notice: { tone: "error" | "success"; text: string } | null;
}) {
  const [state, formAction] = useActionState(login, null);
  const [email, setEmail] = useState("");
  const [resent, setResent] = useState<ActionState>(null);
  const [resending, startResend] = useTransition();

  return (
    <div>
      <h1 className="font-display text-[28px] font-medium tracking-[-0.01em] text-ink-800">Log in</h1>
      <p className="mt-2 text-[15px] text-slate-500">Manage your events, tickets and votes.</p>

      <form action={formAction} className="mt-8 space-y-5" noValidate={false}>
        <input type="hidden" name="next" value={next} />

        {notice && !state && <FormNotice tone={notice.tone}>{notice.text}</FormNotice>}
        {state?.error && (
          <FormNotice tone="error">
            {state.error}
            {state.unconfirmed && (
              <button
                type="button"
                disabled={resending}
                onClick={() =>
                  startResend(async () => setResent(await resendConfirmation(email || state.values?.email || "")))
                }
                className="mt-1 block font-medium underline underline-offset-2 disabled:opacity-60"
              >
                {resending ? "Sending…" : "Resend confirmation email"}
              </button>
            )}
          </FormNotice>
        )}
        {resent?.success && <FormNotice tone="success">{resent.success}</FormNotice>}
        {resent?.error && <FormNotice tone="error">{resent.error}</FormNotice>}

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
            key={state?.values?.email ?? "email"}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <Label htmlFor="password" className="mb-0">
              Password
            </Label>
            <Link href="/forgot-password" className="text-sm text-violet-600 hover:text-violet-700">
              Forgot password?
            </Link>
          </div>
          <PasswordInput id="password" name="password" autoComplete="current-password" required />
        </div>

        <SubmitButton />
      </form>

      <p className="mt-8 text-center text-sm text-slate-500">
        New to DOMNINE?{" "}
        <Link href="/signup" className="font-medium text-violet-600 hover:text-violet-700">
          Create an account
        </Link>
      </p>
    </div>
  );
}

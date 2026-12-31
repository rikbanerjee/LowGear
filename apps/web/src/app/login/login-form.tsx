"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { checkCode, sendLink, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState<LoginState, FormData>(sendLink, {});
  const [code, check] = useActionState<LoginState, FormData>(checkCode, {});
  if (state.sentTo) {
    return (
      <>
        <div role="status">
          <h2 className="text-xl font-semibold">Check your email</h2>
          <p className="mt-2 text-neutral-600">
            We sent an email to <strong>{state.sentTo}</strong>. Tap the button in it, or type its
            code here. It can take a minute, and may land in spam.
          </p>
        </div>
        <form action={check} className="mt-6 space-y-4">
          <input type="hidden" name="email" value={state.sentTo} />
          <input type="hidden" name="next" value={next} />
          <Field
            label="6-digit code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            required
          />
          <FormError message={code.error} />
          <SubmitButton pending="Checking…">Sign in</SubmitButton>
        </form>
        <a href="/login" className="mt-6 inline-block underline">
          Use a different email
        </a>
      </>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <FormError message={state.error} />
      <SubmitButton pending="Sending…">Email me a sign-in link</SubmitButton>
    </form>
  );
}

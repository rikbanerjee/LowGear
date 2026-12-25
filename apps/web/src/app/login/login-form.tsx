"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { sendLink, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action] = useActionState<LoginState, FormData>(sendLink, {});
  if (state.sentTo) {
    return (
      <div role="status">
        <h2 className="text-xl font-semibold">Check your email</h2>
        <p className="mt-2 text-neutral-600">
          We sent a sign-in link to <strong>{state.sentTo}</strong>. It can take a minute, and may
          land in spam.
        </p>
        <a href="/login" className="mt-4 inline-block underline">
          Use a different email
        </a>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <FormError message={state.error} />
      <SubmitButton>Email me a sign-in link</SubmitButton>
    </form>
  );
}

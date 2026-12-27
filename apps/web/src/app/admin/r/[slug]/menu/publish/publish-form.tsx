"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";
import { publish } from "@/app/admin/menu-actions";
import { FormError, SubmitButton } from "@/components/form";

export function PublishForm({
  slug,
  fingerprint,
  isLive,
}: {
  slug: string;
  fingerprint: string;
  isLive: boolean;
}) {
  const [state, action] = useActionState<FormState, FormData>(publish.bind(null, slug), {});
  return (
    <form action={action} className="mt-4 space-y-4">
      <input type="hidden" name="fingerprint" value={fingerprint} />
      <FormError message={state.error} />
      <SubmitButton>{isLive ? "Publish these changes" : "Open my site"}</SubmitButton>
    </form>
  );
}

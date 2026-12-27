"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";
import { saveSection } from "@/app/admin/menu-actions";
import { Field, FormError, SubmitButton } from "@/components/form";

export function AddSection({ slug, first }: { slug: string; first: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(
    saveSection.bind(null, slug, null),
    {},
  );
  return (
    <form action={action} className="mt-10 space-y-4 rounded-xl bg-neutral-100 p-5">
      <Field
        label={first ? "Add your first section" : "Add a section"}
        name="name"
        maxLength={80}
        required
        autoComplete="off"
        hint="Starters, Mains, Drinks"
      />
      <FormError message={state.error} />
      <SubmitButton>Add section</SubmitButton>
    </form>
  );
}

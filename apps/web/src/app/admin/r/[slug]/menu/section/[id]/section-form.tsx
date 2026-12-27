"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/admin/actions";
import { saveSection } from "@/app/admin/menu-actions";
import { Field, FormError, SubmitButton } from "@/components/form";

export function SectionForm({
  slug,
  section,
}: {
  slug: string;
  section: { id: string; name: string; description: string; is_active: boolean };
}) {
  const [state, action] = useActionState<FormState, FormData>(
    saveSection.bind(null, slug, section.id),
    {},
  );
  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-6">
      <Field label="Name" name="name" defaultValue={section.name} maxLength={80} required />
      <Field
        label="Description"
        name="description"
        defaultValue={section.description}
        maxLength={200}
        hint="Optional. For example: Rice comes with every one."
      />
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={section.is_active}
          className="size-5"
        />
        Show this section on the menu
      </label>
      <FormError message={state.error} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}

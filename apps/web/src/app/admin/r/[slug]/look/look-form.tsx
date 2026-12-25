"use client";

import { RestaurantTheme } from "@lowgear/ui";
import { useActionState, useState } from "react";
import { saveLook, type FormState } from "@/app/admin/actions";
import { FormError, SubmitButton } from "@/components/form";

const COLORS = [
  ["Slate", "#1f2937"],
  ["Brick", "#7a1f1f"],
  ["Chili", "#c2410c"],
  ["Turmeric", "#f5d565"],
  ["Basil", "#166534"],
  ["Ocean", "#1e4e79"],
] as const;

export function LookForm({
  slug,
  setup,
  name,
  saved,
}: {
  slug: string;
  setup: boolean;
  name: string;
  saved?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveLook.bind(null, slug), {});
  const [color, setColor] = useState(saved ?? COLORS[0][1]);

  return (
    <form action={action} className="space-y-6">
      {setup && <input type="hidden" name="setup" value="1" />}
      <input type="hidden" name="primary_color" value={color} />
      <RestaurantTheme colors={{ primaryColor: color, accentColor: color }}>
        <div className="rounded-lg bg-brand px-6 py-12 text-brand-foreground">
          <p className="text-2xl font-semibold break-words">{name}</p>
          <p className="mt-1">This is how the top of your site will look.</p>
        </div>
      </RestaurantTheme>
      <div className="flex flex-wrap gap-3">
        {COLORS.map(([label, hex]) => (
          <button
            key={hex}
            type="button"
            aria-label={label}
            aria-pressed={color === hex}
            onClick={() => setColor(hex)}
            style={{ backgroundColor: hex }}
            className="size-11 rounded-full outline-offset-2 aria-pressed:outline-3 aria-pressed:outline-neutral-900"
          />
        ))}
      </div>
      <label className="flex items-center gap-3">
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="h-11 w-14"
        />
        Choose your own color
      </label>
      <p className="text-neutral-600">You&apos;ll be able to add a logo and photos soon.</p>
      <FormError message={state.error} />
      <SubmitButton>{setup ? "Finish" : "Save"}</SubmitButton>
    </form>
  );
}

"use client";

import type { SiteStyle } from "@lowgear/db";
import { PALETTES, siteTheme } from "@lowgear/ui";
import { useActionState, useState } from "react";
import { saveLook, type FormState } from "@/app/admin/actions";
import { FormError, SubmitButton } from "@/components/form";
import "@/components/storefront/fonts.css";
import type { Look } from "@/lib/look";

const STYLES: { id: SiteStyle; name: string; feel: string }[] = [
  { id: "bohemian", name: "Bohemian", feel: "Garlands, prints, rich color" },
  { id: "coastal", name: "Coastal", feel: "Sun, sea, easygoing" },
  { id: "bold", name: "Bold", feel: "Loud, late, big type" },
];

export function LookForm({
  slug,
  setup,
  name,
  saved,
}: {
  slug: string;
  setup: boolean;
  name: string;
  saved: Look;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveLook.bind(null, slug), {});
  const [look, setLook] = useState(saved);
  const preview = `/preview/${slug}?${new URLSearchParams(look)}`;

  const pickStyle = (style: SiteStyle) => {
    const [first] = PALETTES[style];
    // Going back to the saved style brings back the saved colors.
    if (style === saved.style) setLook(saved);
    else if (first) {
      setLook({ style, primary_color: first.primary, accent_color: first.accent });
    }
  };

  return (
    <form action={action} className="space-y-8">
      {setup && <input type="hidden" name="setup" value="1" />}
      <input type="hidden" name="style" value={look.style} />
      <input type="hidden" name="primary_color" value={look.primary_color} />
      <input type="hidden" name="accent_color" value={look.accent_color} />

      <fieldset>
        <legend className="mb-3 text-lg font-semibold">Style</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {STYLES.map((s) => {
            const [first] = PALETTES[s.id];
            const colors =
              s.id === look.style
                ? { primaryColor: look.primary_color, accentColor: look.accent_color }
                : { primaryColor: first?.primary ?? "", accentColor: first?.accent ?? "" };
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={look.style === s.id}
                onClick={() => pickStyle(s.id)}
                className="overflow-hidden rounded-xl border border-neutral-300 text-left outline-offset-2 aria-pressed:outline-3 aria-pressed:outline-neutral-900"
              >
                <span
                  style={siteTheme({ style: s.id, ...colors })}
                  className="flex h-28 items-center justify-center bg-ground px-3 text-center"
                >
                  <span className="display line-clamp-2 text-2xl text-title-on-ground">{name}</span>
                </span>
                <span className="block px-3 py-2.5">
                  <span className="block font-medium">{s.name}</span>
                  <span className="block text-sm text-neutral-600">{s.feel}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-lg font-semibold">Colors</legend>
        <div className="flex flex-wrap gap-3">
          {PALETTES[look.style].map((p) => (
            <button
              key={p.name}
              type="button"
              aria-pressed={look.primary_color === p.primary && look.accent_color === p.accent}
              onClick={() => setLook({ ...look, primary_color: p.primary, accent_color: p.accent })}
              className="flex min-h-12 items-center gap-2.5 rounded-full border border-neutral-300 py-1 pr-4 pl-1.5 outline-offset-2 aria-pressed:outline-3 aria-pressed:outline-neutral-900"
            >
              <span
                className="size-9 rounded-full"
                style={{ background: `linear-gradient(135deg, ${p.primary} 50%, ${p.accent} 50%)` }}
              />
              {p.name}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
          <label className="flex items-center gap-3">
            <input
              type="color"
              value={look.primary_color}
              onChange={(e) => setLook({ ...look, primary_color: e.target.value })}
              className="h-11 w-14"
            />
            Your main color
          </label>
          <label className="flex items-center gap-3">
            <input
              type="color"
              value={look.accent_color}
              onChange={(e) => setLook({ ...look, accent_color: e.target.value })}
              className="h-11 w-14"
            />
            Order button color
          </label>
        </div>
      </fieldset>

      <div>
        <p className="mb-3 text-lg font-semibold">Your site on a phone</p>
        <div className="mx-auto h-[600px] w-[312px] overflow-hidden rounded-[36px] border-[10px] border-neutral-900 bg-neutral-100">
          {/* A new key per look: changing src instead would fill the Back button's history. */}
          <iframe
            key={preview}
            src={preview}
            title="Preview of your site"
            className="h-[773px] w-[389px] origin-top-left scale-75"
          />
        </div>
      </div>
      <FormError message={state.error} />
      <SubmitButton>{setup ? "Finish" : "Save"}</SubmitButton>
    </form>
  );
}

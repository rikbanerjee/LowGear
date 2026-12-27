"use client";

import { ALLERGENS, DIETARY_TAGS, priceInput } from "@lowgear/ordering";
import Link from "next/link";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/admin/actions";
import { saveDish } from "@/app/admin/menu-actions";
import { Field, FormError, SubmitButton } from "@/components/form";
import { inputClass } from "@/components/form-styles";

const words = (id: string) => {
  const text = id.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const chip =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-neutral-300 px-4 has-checked:border-neutral-900 has-checked:bg-neutral-900 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2";

export function DishForm({
  slug,
  sections,
  choices,
  section,
  dish,
}: {
  slug: string;
  sections: { id: string; name: string }[];
  choices: { id: string; name: string; options: string }[];
  section: string;
  dish: {
    id: string;
    name: string;
    description: string;
    price_cents: number;
    dietary_tags: string[];
    allergens: string[] | null;
    group_ids: string[];
  } | null;
}) {
  const [state, action] = useActionState<FormState, FormData>(
    saveDish.bind(null, slug, dish?.id ?? null),
    {},
  );
  const [allergens, setAllergens] = useState(dish?.allergens ?? []);
  const [none, setNone] = useState(dish?.allergens?.length === 0);
  // Choices already on the dish keep their order; the rest follow.
  const listed = [
    ...(dish?.group_ids ?? []).flatMap((id) => choices.find((c) => c.id === id) ?? []),
    ...choices.filter((c) => !dish?.group_ids.includes(c.id)),
  ];

  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-7">
      <Field label="Name" name="name" defaultValue={dish?.name} maxLength={120} required />
      <Field
        label="Price"
        name="price"
        defaultValue={dish ? priceInput(dish.price_cents) : ""}
        inputMode="decimal"
        autoComplete="off"
        placeholder="12.99"
        required
      />
      <div>
        <label htmlFor="category_id" className="mb-1.5 block font-medium">
          Section
        </label>
        <select
          id="category_id"
          name="category_id"
          defaultValue={sections.some((s) => s.id === section) ? section : sections[0]?.id}
          className={inputClass}
        >
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="description" className="mb-1.5 block font-medium">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={2}
          maxLength={500}
          defaultValue={dish?.description}
          className={inputClass}
        />
      </div>

      <fieldset>
        <legend className="mb-2 font-medium">This dish is</legend>
        <div className="flex flex-wrap gap-2">
          {DIETARY_TAGS.map((t) => (
            <label key={t} className={chip}>
              <input
                type="checkbox"
                name="dietary_tags"
                value={t}
                defaultChecked={dish?.dietary_tags.includes(t)}
                className="sr-only"
              />
              {words(t)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 font-medium">It contains</legend>
        <p className="mb-3 text-sm text-neutral-600">
          If you leave this empty, your site tells customers to ask you.
        </p>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((a) => (
            <label key={a} className={chip}>
              <input
                type="checkbox"
                name="allergens"
                value={a}
                checked={allergens.includes(a)}
                onChange={(e) => {
                  setNone(false);
                  setAllergens(
                    e.target.checked ? [...allergens, a] : allergens.filter((x) => x !== a),
                  );
                }}
                className="sr-only"
              />
              {words(a)}
            </label>
          ))}
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            name="no_allergens"
            checked={none}
            onChange={(e) => {
              setNone(e.target.checked);
              if (e.target.checked) setAllergens([]);
            }}
            className="size-5"
          />
          I checked the recipe. It has none of these.
        </label>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-medium">Choices customers get</legend>
        {listed.map((c) => (
          <label key={c.id} className="flex min-h-12 items-center gap-3 py-1">
            <input
              type="checkbox"
              name="group_ids"
              value={c.id}
              defaultChecked={dish?.group_ids.includes(c.id)}
              className="size-5 shrink-0"
            />
            <span>
              {c.name}
              <span className="block text-sm text-neutral-600">{c.options}</span>
            </span>
          </label>
        ))}
        {choices.length === 0 && (
          <p className="text-neutral-600">
            For things like spice level or size, first{" "}
            <Link href={`/admin/r/${slug}/menu/choices/new`} className="underline">
              add a choice
            </Link>
            .
          </p>
        )}
      </fieldset>

      <FormError message={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton>Save dish</SubmitButton>
        {!dish && (
          <button
            name="next"
            value="another"
            className="min-h-11 rounded-lg border border-neutral-400 px-5 font-medium"
          >
            Save and add another
          </button>
        )}
      </div>
    </form>
  );
}

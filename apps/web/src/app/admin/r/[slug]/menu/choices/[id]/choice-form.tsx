"use client";

import { priceInput } from "@lowgear/ordering";
import { useActionState, useRef, useState } from "react";
import type { FormState } from "@/app/admin/actions";
import { saveChoice } from "@/app/admin/menu-actions";
import { Field, FormError, SubmitButton } from "@/components/form";
import { inputClass } from "@/components/form-styles";

interface Row {
  key: number;
  id?: string;
  name: string;
  price: string;
}

export function ChoiceForm({
  slug,
  group,
}: {
  slug: string;
  group: {
    id: string;
    name: string;
    min_select: number;
    max_select: number;
    modifiers: { id: string; name: string; price_cents: number }[];
  } | null;
}) {
  const [state, action] = useActionState<FormState, FormData>(
    saveChoice.bind(null, slug, group?.id ?? null),
    {},
  );
  const [rows, setRows] = useState<Row[]>(
    () =>
      group?.modifiers.map((m, key) => ({
        key,
        id: m.id,
        name: m.name,
        price: m.price_cents ? priceInput(m.price_cents) : "",
      })) ?? [0, 1].map((key) => ({ key, name: "", price: "" })),
  );
  const nextKey = useRef(rows.length);
  const edit = (key: number, change: Partial<Row>) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, ...change } : r)));

  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-7">
      <input
        type="hidden"
        name="options"
        value={JSON.stringify(rows.map(({ id, name, price }) => ({ id, name, price })))}
      />
      <Field
        label="Name"
        name="name"
        defaultValue={group?.name}
        maxLength={80}
        required
        autoComplete="off"
        hint="Spice level, Size, Extras"
      />
      <fieldset>
        <legend className="mb-1 font-medium">Options</legend>
        <p className="mb-3 text-sm text-neutral-600">
          Leave the price empty if it costs nothing extra.
        </p>
        <ul className="space-y-3">
          {rows.map((r, i) => (
            <li key={r.key} className="flex items-center gap-2">
              <input
                aria-label={`Option ${i + 1}`}
                value={r.name}
                maxLength={80}
                onChange={(e) => edit(r.key, { name: e.target.value })}
                className={inputClass}
              />
              <input
                aria-label={`Extra price for option ${i + 1}`}
                value={r.price}
                inputMode="decimal"
                placeholder="+0.00"
                onChange={(e) => edit(r.key, { price: e.target.value })}
                className={`${inputClass} max-w-24`}
              />
              <button
                type="button"
                aria-label={`Remove option ${i + 1}`}
                onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
                className="grid size-11 shrink-0 place-items-center text-2xl text-neutral-600"
              >
                <span aria-hidden>×</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setRows([...rows, { key: nextKey.current++, name: "", price: "" }])}
          className="mt-2 min-h-11 font-medium underline"
        >
          Add an option
        </button>
      </fieldset>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          name="required"
          defaultChecked={group ? group.min_select > 0 : true}
          className="size-5"
        />
        Customers must pick one before ordering
      </label>
      <Field
        label="How many can they pick?"
        name="max_select"
        type="number"
        inputMode="numeric"
        min={1}
        max={30}
        required
        defaultValue={group?.max_select ?? 1}
      />
      <FormError message={state.error} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}

"use client";

import {
  formatCents,
  isSoldOut,
  MAX_QUANTITY,
  selectionProblem,
  type CartLine,
  type MenuItem,
} from "@lowgear/ordering";
import { useEffect, useRef, useState } from "react";
import { allergenText, dietaryText } from "./labels";
import { Photo } from "./photo";

export function DishDialog({
  item,
  soldOut,
  paused,
  onAdd,
  onClose,
}: {
  item: MenuItem;
  soldOut: ReadonlySet<string>;
  paused: boolean;
  onAdd: (line: Omit<CartLine, "id" | "itemId">) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const unavailable = isSoldOut(item, soldOut) || paused;
  const extras = item.modifier_groups
    .flatMap((g) => g.options)
    .filter((o) => chosen.includes(o.id))
    .reduce((sum, o) => sum + o.price_cents, 0);

  const toggle = (group: MenuItem["modifier_groups"][number], id: string) => {
    setProblem(null);
    setChosen((now) => {
      if (now.includes(id)) return now.filter((o) => o !== id);
      const others = new Set(group.options.map((o) => o.id));
      return group.max_select === 1 ? [...now.filter((o) => !others.has(o)), id] : [...now, id];
    });
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      aria-labelledby="dish-name"
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-0 text-neutral-900 backdrop:bg-black/60 sm:m-auto sm:max-w-lg sm:rounded-3xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const wrong = selectionProblem(item, chosen, soldOut);
          if (wrong) setProblem(wrong);
          else onAdd({ optionIds: chosen, quantity, notes: notes.trim() });
        }}
      >
        <div className="relative">
          {item.photo_url && (
            <Photo src={item.photo_url} alt="" sizes="512px" className="h-60 w-full" />
          )}
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label="Close"
            className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-white text-2xl leading-none shadow"
          >
            <span aria-hidden>×</span>
          </button>
        </div>
        <div className="px-5 pt-5 pb-6">
          <h2 id="dish-name" className="display pr-12 text-3xl">
            {item.name}
          </h2>
          {item.description && <p className="mt-2">{item.description}</p>}
          {item.dietary_tags.length > 0 && (
            <p className="mt-2 font-medium">{dietaryText(item.dietary_tags)}</p>
          )}
          <p className="mt-1 text-neutral-600">{allergenText(item.allergens)}</p>

          {item.modifier_groups.map((group) => (
            <fieldset key={group.id} className="mt-6">
              <legend className="text-lg font-bold">
                {group.name}
                <span className="ml-2 text-base font-normal text-neutral-600">
                  {group.min_select > 0
                    ? `Choose ${group.min_select}`
                    : `Optional, up to ${group.max_select}`}
                </span>
              </legend>
              {group.options.map((o) => {
                const gone = soldOut.has(o.id);
                const picked = chosen.includes(o.id);
                const full =
                  group.max_select > 1 &&
                  !picked &&
                  group.options.filter((x) => chosen.includes(x.id)).length >= group.max_select;
                return (
                  <label
                    key={o.id}
                    className="flex min-h-12 items-center gap-3 border-b border-neutral-200 has-disabled:text-neutral-500"
                  >
                    <input
                      type={group.max_select === 1 && group.min_select === 1 ? "radio" : "checkbox"}
                      name={group.id}
                      checked={picked}
                      disabled={gone || full || unavailable}
                      onChange={() => toggle(group, o.id)}
                      className="size-5 accent-[var(--link)]"
                    />
                    <span className="flex-1">{o.name}</span>
                    <span>
                      {gone
                        ? "Sold out"
                        : o.price_cents > 0
                          ? `+${formatCents(o.price_cents)}`
                          : ""}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ))}

          {!unavailable && (
            <>
              <label htmlFor="dish-notes" className="mt-6 block text-lg font-bold">
                Note for the kitchen
              </label>
              <textarea
                id="dish-notes"
                value={notes}
                maxLength={200}
                rows={2}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-2 w-full rounded-xl border border-neutral-400 px-3 py-2 text-base"
              />
              <p className="mt-1 text-base text-neutral-600">
                For an allergy, please call the restaurant too.
              </p>
            </>
          )}
        </div>
        <div className="sticky bottom-0 border-t border-neutral-200 bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <p role="alert" className="mb-2 font-bold text-red-700 empty:hidden">
            {problem}
          </p>
          {unavailable ? (
            <p className="py-3 text-center font-bold">
              {paused ? "Online orders are paused" : "Sold out right now"}
            </p>
          ) : (
            <div className="flex items-center gap-3">
              <Stepper value={quantity} min={1} name={item.name} onChange={setQuantity} />
              <button className="flex min-h-14 flex-1 items-center justify-between gap-2 rounded-site bg-button px-5 text-lg font-bold text-on-button">
                <span>Add</span>
                <span>{formatCents((item.price_cents + extras) * quantity)}</span>
              </button>
            </div>
          )}
        </div>
      </form>
    </dialog>
  );
}

export function Stepper({
  value,
  min,
  name,
  onChange,
}: {
  value: number;
  min: number;
  name: string;
  onChange: (value: number) => void;
}) {
  const button = "grid size-11 place-items-center text-2xl leading-none disabled:opacity-40";
  return (
    <div role="group" aria-label={`Quantity of ${name}`} className="flex items-center">
      <button
        type="button"
        className={button}
        aria-label={value === 1 && min === 0 ? `Remove ${name}` : `One less ${name}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <output className="w-7 text-center text-lg font-bold">{value}</output>
      <button
        type="button"
        className={button}
        aria-label={`One more ${name}`}
        disabled={value >= MAX_QUANTITY}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}

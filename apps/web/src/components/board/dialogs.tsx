"use client";

import type { OrderCard, OrderReason } from "@lowgear/ordering";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { setAvailable } from "@/app/admin/menu-actions";

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
      aria-labelledby="dialog-title"
      className="m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl bg-white p-6 text-lg text-[#1F1026] backdrop:bg-black/70"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="dialog-title" className="text-3xl leading-tight font-extrabold">
          {title}
        </h2>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label="Close"
          className="-mt-1 -mr-2 grid size-12 shrink-0 place-items-center text-4xl leading-none"
        >
          <span aria-hidden>×</span>
        </button>
      </div>
      {children}
    </dialog>
  );
}

const big =
  "min-h-15 w-full rounded-2xl bg-[#1F1026] px-5 text-xl font-extrabold text-white disabled:opacity-50";

export function PauseDialog({
  onPause,
  onClose,
}: {
  onPause: (minutes?: number) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title="Pause online orders" onClose={onClose}>
      <p className="mt-2">Orders you already have stay here.</p>
      <div className="mt-5 grid gap-3">
        {[
          { label: "For 20 minutes", minutes: 20 },
          { label: "For an hour", minutes: 60 },
          { label: "Until I turn them back on", minutes: undefined },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            className={big}
            onClick={() => {
              onPause(o.minutes);
              onClose();
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </Dialog>
  );
}

const REASONS: { why: OrderReason; label: string }[] = [
  { why: "sold_out", label: "We ran out of something" },
  { why: "too_busy", label: "We're too busy" },
  { why: "closing", label: "We're closing early" },
];

export function CantMakeIt({
  slug,
  order,
  onSend,
  onClose,
}: {
  slug: string;
  order: OrderCard;
  onSend: (why: OrderReason) => Promise<boolean>;
  onClose: () => void;
}) {
  const [why, setWhy] = useState<OrderReason | null>(order.status === "ready" ? "no_show" : null);
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [state, setState] = useState<"idle" | "sending" | "not-marked">("idle");
  const dishes = [...new Map(order.items.map((i) => [i.item_id, i.name])).entries()];
  const reasons =
    order.status === "ready"
      ? [{ why: "no_show" as const, label: "Nobody came to pick it up" }, ...REASONS]
      : order.status === "pending"
        ? REASONS
        : [...REASONS, { why: "customer" as const, label: "The customer called to cancel" }];

  async function send() {
    if (!why) return;
    setState("sending");
    // Stop selling it first, so the next customer doesn't run into the same thing.
    const marked = await Promise.all(
      why === "sold_out" ? [...gone].map((id) => setAvailable(slug, "dish", id, false)) : [],
    ).catch(() => [false]);
    const sent = await onSend(why);
    if (sent && marked.every(Boolean)) onClose();
    else setState(sent ? "not-marked" : "idle");
  }

  return (
    <Dialog
      title={
        order.status === "pending"
          ? `Turn down ${order.name}'s order?`
          : `Cancel ${order.name}'s order?`
      }
      onClose={onClose}
    >
      <fieldset className="mt-4">
        <legend className="font-semibold">{order.name} will see why right away.</legend>
        {reasons.map((r) => (
          <label key={r.why} className="mt-1 flex min-h-13 items-center gap-3.5 font-semibold">
            <input
              type="radio"
              name="why"
              checked={why === r.why}
              onChange={() => setWhy(r.why)}
              className="size-6 accent-[#1F1026]"
            />
            {r.label}
          </label>
        ))}
      </fieldset>
      {why === "sold_out" && (
        <fieldset className="mt-3 rounded-2xl bg-[#FFE9BF] px-4 py-3">
          <legend className="float-left w-full font-extrabold">Mark it sold out online?</legend>
          {dishes.map(([id, name]) => (
            <label key={id} className="clear-both flex min-h-12 items-center gap-3.5">
              <input
                type="checkbox"
                checked={gone.has(id)}
                onChange={(e) =>
                  setGone((g) => {
                    const next = new Set(g);
                    if (e.target.checked) next.add(id);
                    else next.delete(id);
                    return next;
                  })
                }
                className="size-6 accent-[#1F1026]"
              />
              {name}
            </label>
          ))}
        </fieldset>
      )}
      <p role="alert" className="mt-3 font-semibold text-[#B3132F] empty:hidden">
        {state === "not-marked" &&
          "The order is off, but marking the dish sold out didn't work. Use the Sold out button."}
      </p>
      <button
        type="button"
        disabled={!why || state !== "idle"}
        onClick={send}
        className={`mt-5 ${big} bg-[#B3132F]`}
      >
        {state === "sending"
          ? "Sending…"
          : order.status === "pending"
            ? "Turn it down"
            : "Cancel the order"}
      </button>
    </Dialog>
  );
}

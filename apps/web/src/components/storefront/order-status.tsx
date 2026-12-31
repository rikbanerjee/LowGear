"use client";

import { clockTime, customerOrderSchema, formatCents, type CustomerOrder } from "@lowgear/ordering";
import { useCallback, useEffect, useState } from "react";
import { mapHref, telHref } from "./view";

const STEPS = [
  { status: "pending", label: "Sent" },
  { status: "accepted", label: "Accepted" },
  { status: "ready", label: "Ready" },
  { status: "completed", label: "Picked up" },
] as const;
const DONE = new Set(["completed", "rejected", "cancelled"]);

function words(order: CustomerOrder): { title: string; line: string } {
  const { name, timezone } = order.restaurant;
  const free = "You don't owe anything.";
  switch (order.status) {
    case "pending":
      return order.slow
        ? {
            title: "Still waiting for a yes",
            line: `This is taking longer than usual. If ${name} doesn't answer soon, we'll call it off and tell you here.`,
          }
        : {
            title: "Sent to the kitchen",
            line: `${name} will answer in a few minutes. Keep this page open.`,
          };
    case "accepted":
    case "preparing":
      return {
        title: "They said yes",
        line: order.ready_estimate
          ? `Pick it up around ${clockTime(order.ready_estimate, timezone)}.`
          : "Your food is on its way to the counter.",
      };
    case "ready":
      return { title: "Come and get it", line: `Your order is at the counter at ${name}.` };
    case "completed":
      return { title: "Enjoy", line: `Thanks for ordering from ${name}.` };
    case "rejected":
      return {
        title: "Sorry, not this time",
        line: `${
          order.reason === "sold_out"
            ? `${name} ran out of something in your order.`
            : order.reason === "closing"
              ? `${name} is closing early.`
              : `${name} is too busy to make this in time.`
        } ${free}`,
      };
    case "cancelled":
      if (order.reason === "customer") return { title: "Order cancelled", line: free };
      if (order.reason === "no_show") {
        return { title: "Order closed", line: "Nobody came to pick this one up." };
      }
      return {
        title: "This order is off",
        line:
          order.reason === "no_answer"
            ? `${name} didn't answer in time, so we cancelled it. ${free} You can call them to order.`
            : `${name} had to cancel it. ${free}`,
      };
  }
}

export function OrderStatusView({ initial, feed }: { initial: CustomerOrder; feed: string }) {
  const [order, setOrder] = useState(initial);
  const [lost, setLost] = useState(false);
  const [cancelling, setCancelling] = useState<"no" | "ask" | "yes" | "failed">("no");
  const over = DONE.has(order.status);

  const load = useCallback(
    async (method: "GET" | "DELETE") => {
      const response = await fetch(feed, { method, signal: AbortSignal.timeout(10_000) });
      const { order: now } = (await response.json()) as { order: unknown };
      setOrder(customerOrderSchema.parse(now));
      setLost(false);
    },
    [feed],
  );

  useEffect(() => {
    if (over) return;
    let misses = 0;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      load("GET").then(
        () => (misses = 0),
        () => ++misses >= 2 && setLost(true),
      );
    };
    const timer = setInterval(check, 7000);
    document.addEventListener("visibilitychange", check);
    addEventListener("online", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      removeEventListener("online", check);
    };
  }, [load, over]);

  const { title, line } = words(order);
  const { restaurant: r } = order;
  useEffect(() => {
    document.title = `${title} | ${r.name}`;
  }, [title, r.name]);

  const reached = STEPS.findIndex(
    (s) => s.status === (order.status === "preparing" ? "accepted" : order.status),
  );
  const good = reached >= 0;

  return (
    <>
      <header className="bg-ground px-5 pt-10 pb-8 text-on-ground">
        <div className="mx-auto max-w-xl">
          <p className="font-bold">
            {r.name}, order no. {order.number}
          </p>
          <div role="status">
            <h1 className="display mt-2 text-5xl text-title-on-ground">{title}</h1>
            <p className="mt-3 text-xl">{line}</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-xl space-y-7 px-5 pt-7 pb-6">
        {lost && (
          <p role="alert" className="rounded-site bg-red-700 p-4 font-bold text-white">
            You seem to be offline. This page may be out of date.
          </p>
        )}
        {good && (
          <ol>
            {STEPS.map((s, i) => (
              <li
                key={s.status}
                aria-current={i === reached ? "step" : undefined}
                className={`flex min-h-13 items-center gap-4 text-lg ${i === reached ? "font-bold" : i > reached ? "text-muted" : ""}`}
              >
                <span
                  aria-hidden
                  className={`grid size-9 place-items-center rounded-full font-bold ${i > reached ? "border-2 border-line" : i === reached ? "bg-button text-on-button" : "bg-ground text-on-ground"}`}
                >
                  {i < reached || order.status === "completed" ? "✓" : i === reached ? "●" : ""}
                </span>
                <span className="flex-1">{s.label}</span>
                {(i === 0 || i === reached) && (
                  <span>{clockTime(i === 0 ? order.created_at : order.status_at, r.timezone)}</span>
                )}
              </li>
            ))}
          </ol>
        )}

        <section className="rounded-site bg-extra2 p-5 text-[#170f26]">
          {r.address && <p className="text-xl font-bold">{r.address}</p>}
          {good && order.status !== "completed" && (
            <p className="mt-1">
              Say order {order.number} at the counter. You pay{" "}
              {formatCents(order.total_cents, order.currency)} there.
            </p>
          )}
          <div className="mt-4 flex gap-3">
            {r.address && good && (
              <a
                href={mapHref(r.address)}
                className="flex min-h-13 flex-1 items-center justify-center rounded-site bg-[#170f26] px-4 font-bold text-white"
              >
                Directions
              </a>
            )}
            {r.phone && (
              <a
                href={telHref(r.phone)}
                className="flex min-h-13 flex-1 items-center justify-center rounded-site bg-white px-4 font-bold text-[#170f26]"
              >
                Call us
              </a>
            )}
          </div>
        </section>

        <section>
          <h2 className="sr-only">What you ordered</h2>
          <ul className="space-y-2">
            {order.items.map((i, n) => (
              <li key={n} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">
                  <span className="font-bold">
                    {i.qty} {i.name}
                  </span>
                  {i.modifiers.length > 0 && (
                    <span className="block">{i.modifiers.map((m) => m.name).join(", ")}</span>
                  )}
                  {i.notes && <span className="block text-muted">“{i.notes}”</span>}
                </span>
                <span>{formatCents(i.line_total_cents, order.currency)}</span>
              </li>
            ))}
          </ul>
          {order.notes && <p className="mt-2 break-words text-muted">“{order.notes}”</p>}
          <p className="mt-3 flex justify-between border-t border-line pt-3">
            <span>Meals tax</span>
            <span>{formatCents(order.tax_cents, order.currency)}</span>
          </p>
          <p className="flex justify-between text-xl font-bold">
            <span>Total</span>
            <span>{formatCents(order.total_cents, order.currency)}</span>
          </p>
        </section>

        {order.status === "pending" && (
          <div>
            {cancelling === "no" ? (
              <button
                type="button"
                onClick={() => setCancelling("ask")}
                className="min-h-11 font-bold underline"
              >
                Cancel this order
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-x-6">
                <button
                  type="button"
                  disabled={cancelling === "yes"}
                  onClick={() => {
                    setCancelling("yes");
                    load("DELETE").then(
                      () => setCancelling("no"),
                      () => setCancelling("failed"),
                    );
                  }}
                  className="min-h-13 rounded-site bg-red-700 px-5 font-bold text-white disabled:opacity-60"
                >
                  {cancelling === "yes" ? "Cancelling…" : "Yes, cancel it"}
                </button>
                <button
                  type="button"
                  onClick={() => setCancelling("no")}
                  className="min-h-13 font-bold underline"
                >
                  Keep it
                </button>
                <p role="alert" className="w-full font-bold empty:hidden">
                  {cancelling === "failed" && "That didn't go through. Try again, or call."}
                </p>
              </div>
            )}
          </div>
        )}
      </main>
    </>
  );
}

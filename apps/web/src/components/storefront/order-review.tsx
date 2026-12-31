"use client";

import { formatCents } from "@lowgear/ordering";
import Link from "next/link";
import { useCart } from "./cart";
import { Checkout, type CheckoutProps } from "./checkout";
import { Stepper } from "./dish-dialog";

export function OrderReview(checkout: CheckoutProps) {
  const { base } = checkout;
  const { lines, menu, setQuantity } = useCart();
  const menuLink = (
    <Link
      href={`${base}/menu`}
      className="mt-5 flex min-h-13 items-center justify-center rounded-site border-2 border-current px-5 font-bold"
    >
      {lines.length ? "Add more" : "See the menu"}
    </Link>
  );
  if (lines.length === 0) {
    return (
      <>
        <p className="mt-3">Nothing here yet.</p>
        {menuLink}
      </>
    );
  }
  return (
    <>
      <ul className="mt-4">
        {lines.map(({ line, item, optionNames, totalCents, problem }) => {
          const name = item?.name ?? "This dish";
          return (
            <li key={line.id} className="border-b border-line py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-xl leading-tight font-bold">{name}</h2>
                  {optionNames.length > 0 && <p className="text-muted">{optionNames.join(", ")}</p>}
                  {line.notes && <p className="break-words text-muted">“{line.notes}”</p>}
                </div>
                <p className={`font-bold ${problem ? "line-through opacity-60" : ""}`}>
                  {formatCents(totalCents, menu.currency)}
                </p>
              </div>
              {problem ? (
                <div className="mt-2 flex items-center justify-between gap-4">
                  <p className="font-bold">{problem}</p>
                  <button
                    type="button"
                    onClick={() => setQuantity(line.id, 0)}
                    className="min-h-11 font-bold underline"
                  >
                    Remove<span className="sr-only"> {name}</span>
                  </button>
                </div>
              ) : (
                <div className="mt-1 -ml-3">
                  <Stepper
                    value={line.quantity}
                    min={0}
                    name={name}
                    onChange={(q) => setQuantity(line.id, q)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {menuLink}
      <Checkout {...checkout} />
    </>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { listDishes, setAvailable, setPortions, type LiveDish } from "@/app/admin/menu-actions";
import { Dialog } from "./dialogs";

/** What the kitchen can change without leaving the order screen. Customers see it at once. */
export function SoldOutDialog({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [dishes, setDishes] = useState<LiveDish[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    listDishes(slug).then(
      (list) => {
        setDishes(list);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, [slug]);
  useEffect(load, [load]);

  const save = async (change: Promise<boolean>) => {
    const ok = await change.catch(() => false);
    setFailed(!ok);
    if (ok) load();
  };

  return (
    <Dialog title="Sold out" onClose={onClose}>
      <p className="mt-2">
        Customers see this right away. Type a number to sell only that many more.
      </p>
      <p role="alert" className="mt-2 font-semibold text-[#B3132F] empty:hidden">
        {failed && "That didn't work. Check the internet, then try again."}
      </p>
      {!dishes && !failed && <p className="mt-5">Loading…</p>}
      <ul className="mt-4 divide-y divide-[#DCCFD9]">
        {dishes?.map((d) => {
          const on = d.available && d.portions !== 0;
          return (
            <li key={d.id} className="flex min-h-16 items-center gap-3 py-2">
              <span className="min-w-0 flex-1 leading-tight font-semibold break-words">
                {d.name}
              </span>
              {on && (
                <input
                  // A fresh box when the count changes underneath, such as after an order.
                  key={d.portions ?? "none"}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={999}
                  defaultValue={d.portions ?? ""}
                  placeholder="Any"
                  aria-label={`How many ${d.name} are left`}
                  onBlur={(e) => {
                    const typed = e.target.value === "" ? null : Number(e.target.value);
                    if (typed !== d.portions) void save(setPortions(slug, d.id, typed));
                  }}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  className="h-12 w-18 rounded-xl border-2 border-[#A592A1] px-2 text-center"
                />
              )}
              <button
                type="button"
                aria-pressed={!on}
                aria-label={on ? `Mark ${d.name} sold out` : `Put ${d.name} back on sale`}
                onClick={() => void save(setAvailable(slug, "dish", d.id, !on))}
                className={`min-h-12 w-32 rounded-xl font-extrabold ${on ? "border-2 border-[#1F1026]" : "bg-[#B3132F] text-white"}`}
              >
                {on ? "On sale" : "Sold out"}
              </button>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}

"use client";

import {
  clockTime,
  formatCents,
  placeProblem,
  taxCents,
  whyNotNow,
  type OrderingStatus,
  type PlaceResult,
} from "@lowgear/ordering";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useCart } from "./cart";
import { rememberOrder } from "./last-order";
import { findSentOrder, forgetSending, sendOrder } from "./send-order";
import { telHref } from "./view";

export interface CheckoutProps {
  base: string;
  restaurant: string;
  phone: string | null;
  timeZone: string;
  menuVersion: number;
  ordering: OrderingStatus | null;
}

const fieldClass =
  "mt-1 block min-h-13 w-full rounded-site border-2 border-current/40 bg-white px-4 text-lg font-normal text-[#170f26] focus:border-current";

export function Checkout(props: CheckoutProps) {
  const { restaurant, phone, timeZone, ordering } = props;
  const { ok, menu, subtotalCents } = useCart();
  const router = useRouter();

  // Hours, sold-out dishes and pickup times move on while a phone is in someone's pocket.
  useEffect(() => {
    const refresh = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      clearInterval(timer);
    };
  }, [router]);

  const opened = useSentOrderCheck(props);
  const closed = ordering && whyNotNow(ordering, timeZone);
  if (!ordering || closed || !ok) {
    return (
      <>
        <dl className="mt-5">
          <Amount label="Subtotal" cents={subtotalCents} currency={menu.currency} strong />
        </dl>
        {!ordering ? (
          <Notice title="This is a demo" phone={null}>
            Nothing can be ordered here.
          </Notice>
        ) : closed ? (
          <Notice title={closed} phone={phone}>
            This order hasn&apos;t been sent. It will still be here when {restaurant} takes orders
            again.
          </Notice>
        ) : (
          <Notice title="Some dishes need a change first" phone={null}>
            Take off anything that is sold out or changed, and you can send your order.
          </Notice>
        )}
      </>
    );
  }
  return <CheckoutForm {...props} ordering={ordering} busy={opened} />;
}

/** Goes to the order's own page. The cart is emptied only once the restaurant has the order. */
function useOpenOrder({ base }: CheckoutProps) {
  const { slug, clear } = useCart();
  const router = useRouter();
  return useCallback(
    (placed: Extract<PlaceResult, { token: string }>) => {
      rememberOrder(slug, placed);
      forgetSending(slug);
      clear();
      router.push(`${base}/o/${placed.token}${placed.same ? "" : "?first=1"}`);
    },
    [base, slug, clear, router],
  );
}

/** Someone who left while an order was being sent may already have one. */
function useSentOrderCheck(props: CheckoutProps): boolean {
  const { slug } = useCart();
  const { base } = props;
  const open = useOpenOrder(props);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  const [found, setFound] = useState(false);
  useEffect(() => {
    let left = false;
    void findSentOrder(base, slug).then((placed) => {
      if (left || !placed || !("token" in placed)) return;
      setFound(true);
      openRef.current(placed);
    });
    return () => {
      left = true;
    };
  }, [base, slug]);
  return found;
}

function CheckoutForm(props: CheckoutProps & { ordering: OrderingStatus; busy: boolean }) {
  const { base, restaurant, phone, timeZone, menuVersion, ordering } = props;
  const { slug, lines, subtotalCents, menu } = useCart();
  const router = useRouter();
  const open = useOpenOrder(props);
  const [later, setLater] = useState(false);
  const [slot, setSlot] = useState("");
  const [sending, setSending] = useState<"no" | "yes" | "again">("no");
  const [problem, setProblem] = useState<{ text: string; call?: boolean; field?: string } | null>(
    null,
  );

  const tax = taxCents(subtotalCents, ordering.tax_percent);
  const total = subtotalCents + tax;
  const wantsLater = later || !ordering.asap;
  const chosen = ordering.slots.includes(slot) ? slot : (ordering.slots[0] ?? "");
  const working = sending !== "no" || props.busy;

  async function send(form: FormData) {
    setProblem(null);
    setSending("yes");
    const result = await sendOrder(
      base,
      slug,
      {
        name: String(form.get("name")),
        phone: String(form.get("phone")),
        notes: String(form.get("notes")),
        pickup_time: wantsLater ? chosen : null,
        menu_version: menuVersion,
        total_cents: total,
        lines: lines.map(({ line }) => ({
          item_id: line.itemId,
          option_ids: line.optionIds,
          quantity: line.quantity,
          notes: line.notes,
        })),
      },
      () => setSending("again"),
    );
    if (result && "token" in result) return open(result);
    setSending("no");
    if (!result) {
      setProblem({
        text: "We couldn't reach the restaurant, so your order may not have arrived. Press send again: you'll never get two orders.",
        call: true,
      });
      return;
    }
    const field = ["name", "phone"].find((f) => f === result.problem);
    setProblem({ text: placeProblem(result), field, call: !field });
    if (field) document.getElementById(`order-${field}`)?.focus();
    else router.refresh();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!working) void send(new FormData(e.currentTarget));
      }}
      className="mt-9"
    >
      <fieldset>
        <legend className="display text-2xl text-title-on-page">When?</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {ordering.asap && (
            <When
              label={`In about ${ordering.pickup_minutes} min`}
              checked={!wantsLater}
              onPick={() => setLater(false)}
            />
          )}
          {ordering.slots.length > 0 && (
            <When label="Later today" checked={wantsLater} onPick={() => setLater(true)} />
          )}
        </div>
        {wantsLater && (
          <label className="mt-3 block font-bold">
            Pickup time
            <select value={chosen} onChange={(e) => setSlot(e.target.value)} className={fieldClass}>
              {ordering.slots.map((s) => (
                <option key={s} value={s}>
                  {clockTime(s, timeZone)}
                </option>
              ))}
            </select>
          </label>
        )}
      </fieldset>

      <h2 className="display mt-8 text-2xl text-title-on-page">Who&apos;s picking up?</h2>
      <label className="mt-3 block font-bold">
        Name
        <input
          id="order-name"
          name="name"
          required
          maxLength={80}
          autoComplete="name"
          aria-invalid={problem?.field === "name"}
          aria-describedby="order-problem"
          className={fieldClass}
        />
      </label>
      <label className="mt-4 block font-bold">
        Mobile number
        <input
          id="order-phone"
          name="phone"
          type="tel"
          required
          maxLength={30}
          autoComplete="tel"
          aria-invalid={problem?.field === "phone"}
          aria-describedby="order-problem"
          className={fieldClass}
        />
      </label>
      <p className="mt-1 text-muted">
        Only so {restaurant} can call you if something&apos;s wrong with your order.
      </p>
      <label className="mt-4 block font-bold">
        Anything else? (optional)
        <textarea name="notes" rows={2} maxLength={300} className={`${fieldClass} py-3`} />
      </label>

      <dl className="mt-8 space-y-1 border-t border-line pt-4">
        <Amount label="Food" cents={subtotalCents} currency={menu.currency} />
        <Amount
          label={`Meals tax, ${ordering.tax_percent}%`}
          cents={tax}
          currency={menu.currency}
        />
        <Amount label="Total" cents={total} currency={menu.currency} strong />
      </dl>
      <p className="mt-1 text-muted">You pay at the counter when you pick up.</p>

      <div id="order-problem" role="alert">
        {problem && (
          <div className="mt-5 rounded-site bg-red-700 p-4 font-bold text-white">
            {problem.text}
            {problem.call && phone && (
              <a href={telHref(phone)} className="mt-1 flex min-h-11 items-center underline">
                Call {phone}
              </a>
            )}
          </div>
        )}
      </div>
      <button
        disabled={working}
        className="mt-5 flex min-h-16 w-full items-center justify-between gap-4 rounded-site bg-button px-6 text-xl font-bold text-on-button disabled:justify-center disabled:opacity-80"
      >
        {working ? (
          sending === "again" ? (
            "Still sending. Keep this page open"
          ) : (
            "Sending…"
          )
        ) : (
          <>
            <span>Send to the kitchen</span>
            <span>{formatCents(total, menu.currency)}</span>
          </>
        )}
      </button>
    </form>
  );
}

function When({ label, checked, onPick }: { label: string; checked: boolean; onPick: () => void }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-center rounded-site border-2 border-current/40 px-3 text-center leading-tight font-bold has-checked:border-ground has-checked:bg-ground has-checked:text-on-ground has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
      <input type="radio" name="when" checked={checked} onChange={onPick} className="sr-only" />
      {label}
    </label>
  );
}

function Amount({
  label,
  cents,
  currency,
  strong,
}: {
  label: string;
  cents: number;
  currency: string;
  strong?: boolean;
}) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "pt-1 text-2xl font-bold" : ""}`}>
      <dt>{label}</dt>
      <dd>{formatCents(cents, currency)}</dd>
    </div>
  );
}

function Notice({
  title,
  phone,
  children,
}: {
  title: string;
  phone: string | null;
  children: ReactNode;
}) {
  return (
    <div className="mt-6 rounded-site bg-extra2 p-5 text-[#170f26]">
      <p className="text-lg font-bold">{title}</p>
      <p className="mt-1">{children}</p>
      {phone && (
        <a
          href={telHref(phone)}
          className="mt-4 flex min-h-13 items-center justify-center rounded-site bg-[#170f26] px-5 font-bold text-white"
        >
          Call {phone}
        </a>
      )}
    </div>
  );
}

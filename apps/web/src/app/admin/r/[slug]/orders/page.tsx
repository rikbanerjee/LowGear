import {
  clockTime,
  formatCents,
  formatPhone,
  orderHistorySchema,
  type OrderCard,
  type OrderReason,
} from "@lowgear/ordering";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { requireRestaurant } from "@/lib/admin";

const REASONS: Record<OrderReason, string> = {
  too_busy: "too busy",
  sold_out: "sold out",
  closing: "closing early",
  no_answer: "nobody answered",
  customer: "customer cancelled",
  no_show: "nobody came",
};

function status(o: OrderCard): string {
  if (o.reason)
    return `${o.status === "rejected" ? "Turned down" : "Cancelled"}, ${REASONS[o.reason]}`;
  if (o.status === "completed") return "Paid and picked up";
  return o.status === "pending"
    ? "Waiting for an answer"
    : o.status === "ready"
      ? "Ready"
      : "Cooking";
}

function step(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const inWords = (day: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(`${day}T00:00:00Z`));

export default async function OrdersPage({
  params,
  searchParams,
}: PageProps<"/admin/r/[slug]/orders">) {
  const r = await requireRestaurant((await params).slug);
  const { day } = await searchParams;
  const asked =
    typeof day === "string" && /^20\d\d-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day));
  const { data, error } = await r.client.rpc("order_history", {
    target: r.id,
    ...(asked && { day }),
  });
  if (error) throw new Error(`Could not load orders: ${error.message}`);
  const h = orderHistorySchema.parse(data);
  const here = `/admin/r/${r.slug}/orders`;
  const move = "flex min-h-11 items-center underline";
  return (
    <>
      <BackLink href={`/admin/r/${r.slug}`}>{r.name}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight">
        {h.day === h.today ? "Today" : inWords(h.day)}
      </h1>
      <nav aria-label="Days" className="mt-2 flex gap-6">
        <Link href={`${here}?day=${step(h.day, -1)}`} className={move}>
          Day before
        </Link>
        {h.day < h.today && (
          <Link href={`${here}?day=${step(h.day, 1)}`} className={move}>
            Day after
          </Link>
        )}
      </nav>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl bg-neutral-100 px-5 py-4 sm:grid-cols-4">
        {[
          ["Picked up", h.picked_up],
          ["Food", formatCents(h.food_cents)],
          ["Meals tax", formatCents(h.tax_cents)],
          ["Total", formatCents(h.total_cents)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-neutral-600">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {h.not_made > 0 && (
        <p className="mt-2 text-neutral-600">
          {h.not_made} not made. {h.not_made === 1 ? "It isn't" : "They aren't"} in the totals.
        </p>
      )}
      {h.orders.length === 0 && <p className="mt-8">No orders this day.</p>}
      <ul className="mt-6 divide-y divide-neutral-200">
        {h.orders.map((o) => (
          <li key={o.id} className="py-4">
            <p className="flex justify-between gap-4 font-medium">
              <span className="min-w-0 break-words">
                No. {o.number}, {o.name}
              </span>
              <span>{formatCents(o.total_cents, o.currency)}</span>
            </p>
            <p className="text-neutral-600">
              {clockTime(o.created_at, r.timezone)}. {status(o)}
              {o.phone && `. ${formatPhone(o.phone)}`}
            </p>
            <p className="mt-1 break-words">
              {o.items
                .map(
                  (i) =>
                    `${i.qty} ${i.name}${i.modifiers.length ? ` (${i.modifiers.map((m) => m.name).join(", ")})` : ""}`,
                )
                .join(", ")}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

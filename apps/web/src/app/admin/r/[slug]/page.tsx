import Link from "next/link";
import { boardFeedSchema, whyNotNow } from "@lowgear/ordering";
import { setPaused } from "@/app/admin/menu-actions";
import { buttonClass } from "@/components/form-styles";
import { LiveSwitch } from "@/components/live-switch";
import { requireRestaurant } from "@/lib/admin";

export default async function RestaurantOverview({ params }: PageProps<"/admin/r/[slug]">) {
  const r = await requireRestaurant((await params).slug);
  const slug = r.slug;
  const { data, error } = await r.client.rpc("board_feed", {
    target: r.id,
    session: crypto.randomUUID(),
    live: false,
  });
  if (error) throw new Error(`Could not load orders: ${error.message}`);
  const orders = boardFeedSchema.parse(data);
  const waiting = orders.orders.filter((o) => o.status === "pending").length;
  async function resume(on: boolean) {
    "use server";
    return setPaused(slug, !on);
  }
  const steps = [
    { href: "details", label: "Address and contact", done: Boolean(r.address && r.phone) },
    { href: "hours", label: "Opening hours", done: r.opening_hours.length > 0 },
    { href: "look", label: "Look", done: true },
    { href: "words", label: "Home page words", done: Boolean(r.branding?.story) },
  ];
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{r.name}</h1>
      <p className="mt-2 text-neutral-600">
        {r.status === "published"
          ? "Your site is live."
          : "Your site is private. It goes live when you publish your menu."}
      </p>
      <p className="mt-1">
        <a
          href={r.status === "published" ? `/s/${r.slug}` : `/preview/${r.slug}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center underline"
        >
          {r.status === "published" ? "See your site" : "Preview your site"}
        </a>
      </p>
      {r.status === "published" && (
        <section
          aria-labelledby="orders"
          className={`mt-4 rounded-xl px-5 py-4 ${orders.state === "open" ? "bg-green-100" : orders.state === "closed" || orders.state === "ended" ? "bg-neutral-100" : "bg-red-100"}`}
        >
          <div className="flex items-center justify-between gap-4">
            <h2 id="orders" className="font-medium">
              {orders.state === "offline"
                ? "No order screen is on"
                : (whyNotNow(orders, r.timezone) ?? "Taking online orders")}
            </h2>
            <LiveSwitch
              label="Online orders"
              on={!orders.paused}
              onText="On"
              offText="Paused"
              save={resume}
            />
          </div>
          {orders.state === "offline" && (
            <p className="mt-1">
              Customers can&apos;t order until you open the order screen and leave it on.
            </p>
          )}
          <a href={`/board/${r.slug}`} className={`mt-3 w-full ${buttonClass}`}>
            {waiting ? `Answer ${waiting} waiting` : "Open the order screen"}
          </a>
          <Link
            href={`/admin/r/${r.slug}/orders`}
            className="mt-1 flex min-h-11 items-center underline"
          >
            Past orders
          </Link>
        </section>
      )}
      <Link href={`/admin/r/${r.slug}/menu`} className={`mt-6 w-full ${buttonClass}`}>
        {r.menu_version ? "Open the menu" : "Build your menu"}
      </Link>
      <ul className="mt-6 divide-y divide-neutral-200 border-y border-neutral-200">
        {steps.map((s) => (
          <li key={s.href} className="flex items-center justify-between gap-4 py-4">
            <span>
              <span className="font-medium">{s.label}</span>
              {!s.done && <span className="ml-2 text-sm text-amber-800">Not finished</span>}
            </span>
            {r.canEdit && (
              <Link href={`/admin/r/${r.slug}/${s.href}`} className="py-2 underline">
                Edit<span className="sr-only"> {s.label.toLowerCase()}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

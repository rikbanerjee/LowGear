import Link from "next/link";
import { setPaused } from "@/app/admin/menu-actions";
import { buttonClass } from "@/components/form-styles";
import { LiveSwitch } from "@/components/live-switch";
import { requireRestaurant } from "@/lib/admin";

export default async function RestaurantOverview({ params }: PageProps<"/admin/r/[slug]">) {
  const r = await requireRestaurant((await params).slug);
  const slug = r.slug;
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
      {r.status === "published" && r.canEdit && (
        <div
          className={`mt-4 flex items-center justify-between gap-4 rounded-xl px-5 py-3 ${r.ordering_paused ? "bg-red-100" : "bg-green-100"}`}
        >
          <p className="font-medium">
            {r.ordering_paused ? "Online orders are paused" : "Online orders are on"}
          </p>
          <LiveSwitch
            label="Online orders"
            on={!r.ordering_paused}
            onText="On"
            offText="Paused"
            save={resume}
          />
        </div>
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

import Link from "next/link";
import { requireRestaurant } from "@/lib/admin";

export default async function RestaurantOverview({ params }: PageProps<"/admin/r/[slug]">) {
  const r = await requireRestaurant((await params).slug);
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
      <ul className="mt-8 divide-y divide-neutral-200 border-y border-neutral-200">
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
        <li className="flex items-center justify-between gap-4 py-4">
          <span className="font-medium">Menu</span>
          <span className="text-sm text-neutral-600">Coming soon</span>
        </li>
      </ul>
    </>
  );
}

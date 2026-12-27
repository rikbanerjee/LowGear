import { formatCents } from "@lowgear/ordering";
import Link from "next/link";
import { notFound } from "next/navigation";
import { setAvailable } from "@/app/admin/menu-actions";
import { BackLink } from "@/components/back-link";
import { buttonClass } from "@/components/form-styles";
import { LiveSwitch } from "@/components/live-switch";
import { requireRestaurant } from "@/lib/admin";
import { loadMenu } from "@/lib/menu-admin";

export default async function ChoicesPage({ params }: PageProps<"/admin/r/[slug]/menu/choices">) {
  const r = await requireRestaurant((await params).slug);
  if (!r.canEdit) notFound();
  const { groups } = await loadMenu(r.slug);
  const here = `/admin/r/${r.slug}/menu`;
  return (
    <>
      <BackLink href={here}>Menu</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight">Choices and extras</h1>
      <p className="mt-3 mb-6 text-neutral-600">
        Spice level, size, add-ons. Set one up here, then use it on as many dishes as you like.
      </p>
      <Link href={`${here}/choices/new`} className={buttonClass}>
        Add a choice
      </Link>
      {groups.map((g) => {
        const dishes = g.menu_item_modifier_groups.length;
        return (
          <section key={g.id} aria-labelledby={g.id} className="mt-9">
            <div className="flex items-center justify-between gap-4 border-b-2 border-neutral-900 pb-1">
              <h2 id={g.id} className="text-xl font-semibold break-words">
                {g.name}
              </h2>
              <Link
                href={`${here}/choices/${g.id}`}
                className="flex min-h-11 items-center underline"
              >
                Edit<span className="sr-only"> {g.name}</span>
              </Link>
            </div>
            <p className="pt-2 text-sm text-neutral-600">
              {g.min_select > 0 ? "Customers must pick" : "Optional"}, up to {g.max_select}.{" "}
              {dishes === 0
                ? "Not used on any dish yet."
                : `On ${dishes} ${dishes === 1 ? "dish" : "dishes"}.`}
            </p>
            <ul className="divide-y divide-neutral-200">
              {g.modifiers.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-4 py-1.5">
                  <span className="min-w-0 break-words">
                    {m.name}
                    {m.price_cents > 0 && (
                      <span className="ml-2 text-neutral-600">+{formatCents(m.price_cents)}</span>
                    )}
                  </span>
                  <LiveSwitch
                    label={`${m.name} is on sale`}
                    on={m.is_available}
                    onText="On sale"
                    offText="Sold out"
                    save={setAvailable.bind(null, r.slug, "option", m.id)}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

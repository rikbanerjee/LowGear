import { formatCents } from "@lowgear/ordering";
import Link from "next/link";
import { move, setAvailable } from "@/app/admin/menu-actions";
import { BackLink } from "@/components/back-link";
import { buttonClass } from "@/components/form-styles";
import { LiveSwitch } from "@/components/live-switch";
import { requireRestaurant } from "@/lib/admin";
import { loadMenu, loadPublishReview } from "@/lib/menu-admin";
import { AddSection } from "./add-section";

export default async function MenuPage({
  params,
  searchParams,
}: PageProps<"/admin/r/[slug]/menu">) {
  const r = await requireRestaurant((await params).slug);
  const search = await searchParams;
  const ordering = r.canEdit && search.order === "1";
  const [{ sections, groups }, review] = await Promise.all([
    loadMenu(r.slug),
    loadPublishReview(r.slug),
  ]);
  const here = `/admin/r/${r.slug}/menu`;
  const waiting = review.changes.length;
  return (
    <>
      <BackLink href={`/admin/r/${r.slug}`}>{r.name}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight">Menu</h1>

      {search.published === "1" && waiting === 0 && (
        <p role="status" className="mt-4 rounded-lg bg-green-100 px-4 py-3 text-green-950">
          Your menu is live.{" "}
          <a href={`/s/${r.slug}`} className="font-medium underline">
            See your site
          </a>
        </p>
      )}
      {r.canEdit && waiting > 0 && (
        <div className="sticky top-0 z-10 -mx-6 mt-4 flex items-center justify-between gap-4 border-y border-amber-300 bg-amber-100 px-6 py-3">
          <p className="text-amber-950">
            {!review.isLive
              ? "Not live yet"
              : waiting === 1
                ? "1 change isn't live yet"
                : `${waiting} changes aren't live yet`}
          </p>
          <Link href={`${here}/publish`} className={buttonClass}>
            Review
          </Link>
        </div>
      )}
      <p className="mt-4 text-neutral-600">
        {review.isLive
          ? "Sold out shows on your site right away. Other changes wait until you publish."
          : "Add your sections and dishes here. Nothing shows on your site until you publish."}
      </p>

      {r.canEdit && (
        <p className="mt-2 flex flex-wrap gap-x-6">
          <Link href={`${here}/choices`} className="flex min-h-11 items-center underline">
            Choices and extras{groups.length ? ` (${groups.length})` : ""}
          </Link>
          {sections.length > 0 && (
            <Link
              href={ordering ? here : `${here}?order=1`}
              className="flex min-h-11 items-center underline"
            >
              {ordering ? "Done moving" : "Change the order"}
            </Link>
          )}
        </p>
      )}

      {sections.map((s, i) => (
        <section key={s.id} aria-labelledby={s.id} className="mt-8">
          <div className="flex items-center justify-between gap-4 border-b-2 border-neutral-900 pb-1">
            <h2 id={s.id} className="text-xl font-semibold break-words">
              {s.name}
              {!s.is_active && (
                <span className="ml-2 text-base font-normal text-neutral-600">Hidden</span>
              )}
            </h2>
            {ordering ? (
              <Mover
                name={s.name}
                first={i === 0}
                last={i === sections.length - 1}
                move={(step) => move.bind(null, r.slug, "section", s.id, step)}
              />
            ) : (
              r.canEdit && (
                <Link
                  href={`${here}/section/${s.id}`}
                  className="flex min-h-11 items-center underline"
                >
                  Edit<span className="sr-only"> {s.name}</span>
                </Link>
              )
            )}
          </div>
          <ul className="divide-y divide-neutral-200">
            {s.menu_items.map((d, n) => (
              <li key={d.id} className="flex items-center justify-between gap-4 py-2">
                <DishName href={r.canEdit && !ordering ? `${here}/dish/${d.id}` : null}>
                  <span className="block font-medium break-words">{d.name}</span>
                  <span className="block text-neutral-600">
                    {formatCents(d.price_cents)}
                    {d.portions_left !== null && `, ${d.portions_left} left`}
                  </span>
                </DishName>
                {ordering ? (
                  <Mover
                    name={d.name}
                    first={n === 0}
                    last={n === s.menu_items.length - 1}
                    move={(step) => move.bind(null, r.slug, "dish", d.id, step)}
                  />
                ) : (
                  <LiveSwitch
                    label={`${d.name} is on sale`}
                    on={d.is_available && d.portions_left !== 0}
                    onText="On sale"
                    offText="Sold out"
                    save={setAvailable.bind(null, r.slug, "dish", d.id)}
                  />
                )}
              </li>
            ))}
          </ul>
          {r.canEdit && !ordering && (
            <Link
              href={`${here}/dish/new?section=${s.id}`}
              className="flex min-h-12 items-center font-medium underline"
            >
              Add a dish<span className="sr-only"> to {s.name}</span>
            </Link>
          )}
        </section>
      ))}

      {r.canEdit && !ordering && <AddSection slug={r.slug} first={sections.length === 0} />}
    </>
  );
}

function DishName({ href, children }: { href: string | null; children: React.ReactNode }) {
  const className = "block min-h-11 min-w-0 flex-1 py-1";
  return href ? (
    <Link href={href} className={`${className} hover:underline`}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

function Mover({
  name,
  first,
  last,
  move,
}: {
  name: string;
  first: boolean;
  last: boolean;
  move: (step: 1 | -1) => () => Promise<void>;
}) {
  const button =
    "grid size-11 place-items-center rounded-lg border border-neutral-300 text-lg disabled:opacity-30";
  return (
    <span className="flex shrink-0 gap-2">
      <form action={move(-1)}>
        <button className={button} disabled={first} aria-label={`Move ${name} up`}>
          ↑
        </button>
      </form>
      <form action={move(1)}>
        <button className={button} disabled={last} aria-label={`Move ${name} down`}>
          ↓
        </button>
      </form>
    </span>
  );
}

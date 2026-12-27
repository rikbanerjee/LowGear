import type { MenuChange } from "@lowgear/ordering";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { requireRestaurant } from "@/lib/admin";
import { loadPublishReview, missingBeforeLaunch } from "@/lib/menu-admin";
import { PublishForm } from "./publish-form";

const HEADINGS: [MenuChange["kind"], string][] = [
  ["price", "Prices"],
  ["added", "New dishes"],
  ["removed", "Removed dishes"],
  ["edited", "Other edits"],
];

export default async function PublishPage({ params }: PageProps<"/admin/r/[slug]/menu/publish">) {
  const r = await requireRestaurant((await params).slug);
  if (!r.canEdit) notFound();
  const { changes, draft, fingerprint, isLive } = await loadPublishReview(r.slug);
  const missing = missingBeforeLaunch(r);
  const check = changes.filter((c) => c.check).length;
  return (
    <>
      <BackLink href={`/admin/r/${r.slug}/menu`}>Menu</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight">
        {isLive ? "Check before it goes live" : "Ready to open your site?"}
      </h1>
      {!draft ? (
        <p className="mt-4">Add at least one dish first.</p>
      ) : changes.length === 0 ? (
        <p className="mt-4">Everything is already live.</p>
      ) : (
        <>
          {check > 0 && (
            <p className="mt-4 rounded-lg bg-amber-100 px-4 py-3 text-amber-950">
              {check === 1 ? "One price moved a lot." : `${check} prices moved a lot.`} Make sure{" "}
              {check === 1 ? "it's" : "they're"} right.
            </p>
          )}
          {HEADINGS.map(([kind, heading]) => {
            const list = changes.filter((c) => c.kind === kind);
            if (list.length === 0) return null;
            return (
              <section key={kind} className="mt-7">
                <h2 className="border-b-2 border-neutral-900 pb-1.5 text-xl font-semibold">
                  {heading}
                </h2>
                <ul className="divide-y divide-neutral-200">
                  {list.map((c) => (
                    <li
                      key={`${c.name}-${c.detail}`}
                      className={`flex justify-between gap-4 py-2.5 ${c.check ? "-mx-3 bg-amber-100 px-3 font-semibold text-amber-950" : ""}`}
                    >
                      <span className="min-w-0 break-words">{c.name}</span>
                      <span className="text-right">
                        {c.check && <span className="sr-only">Check this: </span>}
                        {c.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <p className="mt-7">
            <a
              href={`/preview/${r.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center underline"
            >
              See your home page with these changes
            </a>
          </p>
          {missing.length > 0 ? (
            <div className="mt-4 rounded-lg bg-neutral-100 p-5">
              <p className="font-medium">Customers need these before you open:</p>
              <ul className="mt-1">
                {missing.map((m) => (
                  <li key={m.href}>
                    <Link
                      href={`/admin/r/${r.slug}/${m.href}`}
                      className="flex min-h-11 items-center underline"
                    >
                      {m.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <PublishForm slug={r.slug} fingerprint={fingerprint} isLive={isLive} />
          )}
        </>
      )}
    </>
  );
}

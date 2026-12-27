import { formatCents, isSoldOut } from "@lowgear/ordering";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddButton, DishButton } from "@/components/storefront/cart";
import { allergenText, dietaryText } from "@/components/storefront/labels";
import { MenuNav } from "@/components/storefront/menu-nav";
import { Photo } from "@/components/storefront/photo";
import { SiteHeader } from "@/components/storefront/site-header";
import { siteView } from "@/components/storefront/view";
import { loadSite, siteBase } from "@/lib/site";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage({ params }: PageProps<"/s/[slug]/menu">) {
  const { slug } = await params;
  const site = await loadSite(slug);
  if (!site) notFound();
  const { menu, soldOut } = site;
  const view = siteView(site.restaurant, menu, soldOut, await siteBase(slug));
  return (
    <>
      <SiteHeader view={view} />
      <MenuNav sections={menu.categories.map((c) => ({ id: c.id, name: c.name }))} />
      <main className="mx-auto max-w-5xl px-5 pb-12">
        <h1 className="sr-only">Menu</h1>
        {menu.categories.map((c) => (
          <section key={c.id} id={c.id} className="scroll-mt-20 pt-8">
            <h2 className="display text-4xl text-title-on-page">{c.name}</h2>
            {c.description && <p className="mt-1.5 text-muted">{c.description}</p>}
            <ul className="mt-2 md:grid md:grid-cols-2 md:gap-x-12">
              {c.items.map((item) => {
                const gone = isSoldOut(item, soldOut);
                return (
                  <li key={item.id} className="flex gap-4 border-b border-line py-5">
                    <DishButton item={item} className="min-w-0 flex-1 self-start">
                      <span className="block text-xl leading-tight font-bold">{item.name}</span>
                      <span className="mt-1 block leading-snug text-muted">{item.description}</span>
                      <span className="mt-2 block font-bold">
                        {formatCents(item.price_cents, menu.currency)}
                      </span>
                      {item.dietary_tags.length > 0 && (
                        <span className="block text-base">{dietaryText(item.dietary_tags)}</span>
                      )}
                      <span className="block text-base text-muted">
                        {allergenText(item.allergens)}
                      </span>
                    </DishButton>
                    <div
                      className={
                        item.photo_url
                          ? "flex w-31 shrink-0 flex-col items-center"
                          : "flex shrink-0 items-center"
                      }
                    >
                      {item.photo_url && (
                        <Photo
                          src={item.photo_url}
                          alt=""
                          sizes="124px"
                          className={`aspect-square w-full rounded-2xl ${gone ? "opacity-40" : ""}`}
                        />
                      )}
                      <AddButton
                        item={item}
                        className={`min-h-12 min-w-24 rounded-full border-3 border-page bg-button px-4 font-bold text-on-button ${item.photo_url ? "relative -mt-6" : ""}`}
                      >
                        Add
                      </AddButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}

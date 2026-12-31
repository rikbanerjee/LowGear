import { findDemoMenu, RESTAURANT_COLUMNS, toRestaurant } from "@lowgear/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "@/components/storefront/frame";
import { Home } from "@/components/storefront/home";
import { siteView } from "@/components/storefront/view";
import { requireRestaurant } from "@/lib/admin";
import { lookSchema } from "@/lib/look";
import { loadDraft, loadMenu } from "@/lib/menu-admin";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

const SAMPLES = {
  bohemian: "marigold-house",
  coastal: "tamarind-cove",
  bold: "night-dough",
} as const;

/** The owner's home page with the draft menu, and any look they haven't saved yet. Only their team can open it. */
export default async function PreviewPage({ params, searchParams }: PageProps<"/preview/[slug]">) {
  const { slug } = await params;
  const { client, id } = await requireRestaurant(slug);
  const { data, error } = await client
    .from("restaurants")
    .select(RESTAURANT_COLUMNS)
    .eq("id", id)
    .single();
  if (error) throw new Error(`Could not load preview: ${error.message}`);
  const restaurant = toRestaurant(data);
  const look = lookSchema.safeParse(await searchParams);
  if (look.success) {
    restaurant.site.style = look.data.style;
    restaurant.site.primaryColor = look.data.primary_color;
    restaurant.site.accentColor = look.data.accent_color;
  }
  const [own, { sections, groups }] = await Promise.all([loadDraft(slug), loadMenu(slug)]);
  const gone = [
    ...sections
      .flatMap((s) => s.menu_items)
      .filter((d) => !d.is_available || d.portions_left === 0),
    ...groups.flatMap((g) => g.modifiers).filter((m) => !m.is_available),
  ].map((x) => x.id);
  const shown = own
    ? { menu: own, soldOut: new Set(gone) }
    : findDemoMenu(SAMPLES[restaurant.site.style]);
  if (!shown) notFound();
  return (
    // Inert: it can be scrolled, but nothing in it can be pressed.
    <div inert>
      {!own && (
        <p className="bg-neutral-900 px-4 py-2 text-center text-base text-white">
          Sample dishes, until your menu is in
        </p>
      )}
      <SiteFrame
        restaurant={restaurant}
        menu={shown.menu}
        soldOut={shown.soldOut}
        paused={restaurant.orderingPaused}
        base=""
      >
        <Home view={siteView({ restaurant, ordering: null, ...shown }, "")} />
      </SiteFrame>
    </div>
  );
}

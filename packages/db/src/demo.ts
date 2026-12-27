import { menuSchema } from "@lowgear/ordering";
import data from "./demo-data.json" with { type: "json" };
import type { PublishedMenu } from "./menus";
import type { Restaurant } from "./restaurants";

/**
 * The tenants in supabase/seed.sql, for running without a database.
 * demo-data.json is written by "pnpm demo:data". Don't edit it by hand.
 */
const DEMOS = data as unknown as {
  restaurant: Restaurant;
  version: number;
  menu: unknown;
  soldOut: string[];
}[];

export const DEMO_RESTAURANTS: readonly Restaurant[] = DEMOS.map((d) => d.restaurant);

export function findDemoRestaurant(slug: string): Restaurant | null {
  return DEMO_RESTAURANTS.find((r) => r.slug === slug) ?? null;
}

export function findDemoMenu(slug: string): PublishedMenu | null {
  const demo = DEMOS.find((d) => d.restaurant.slug === slug);
  if (!demo) return null;
  return {
    version: demo.version,
    menu: menuSchema.parse(demo.menu),
    soldOut: new Set(demo.soldOut),
  };
}

import type { Restaurant } from "./restaurants";

/** Same two fictional tenants as supabase/seed.sql, for running without a database. */
export const DEMO_RESTAURANTS: readonly Restaurant[] = [
  {
    slug: "saffron-lane",
    name: "Saffron Lane",
    description: "Home-style North Indian cooking, tandoor breads and slow-cooked curries.",
    cuisine: "Indian",
    phone: "+1 508-555-0101",
    address: "1 Demo Street, Westborough, MA",
    timezone: "America/New_York",
    orderingPaused: false,
    primaryColor: "#7a1f1f",
    accentColor: "#e8a33d",
  },
  {
    slug: "maple-cafe",
    name: "Maple Cafe",
    description: "Neighborhood coffee, breakfast sandwiches and fresh bakes.",
    cuisine: "Cafe",
    phone: "+1 508-555-0102",
    address: "2 Demo Street, Shrewsbury, MA",
    timezone: "America/New_York",
    orderingPaused: false,
    primaryColor: "#f5d565",
    accentColor: "#2f5d50",
  },
];

export function findDemoRestaurant(slug: string): Restaurant | null {
  return DEMO_RESTAURANTS.find((r) => r.slug === slug) ?? null;
}

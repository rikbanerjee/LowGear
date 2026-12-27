import "server-only";
import {
  createPublicClient,
  findDemoMenu,
  findDemoRestaurant,
  getPublishedMenu,
  getPublishedRestaurant,
  type PublishedMenu,
  type Restaurant,
} from "@lowgear/db";
import { headers } from "next/headers";
import { cache } from "react";
import { supabaseConfig } from "./supabase/config";
import { isValidSlug, tenantFromHost } from "./tenant";

export interface Site extends PublishedMenu {
  restaurant: Restaurant;
}

/** A live restaurant with its menu, or null. Shared by the layout and page of one request. */
export const loadSite = cache(async (slug: string): Promise<Site | null> => {
  if (!isValidSlug(slug)) return null;
  const config = supabaseConfig();
  if (config) {
    const client = createPublicClient(config.url, config.key);
    const restaurant = await getPublishedRestaurant(client, slug);
    const published = restaurant && (await getPublishedMenu(client, restaurant.id));
    return published ? { restaurant, ...published } : null;
  }
  // Never let a misconfigured production site quietly show demo restaurants.
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set in production");
  }
  const restaurant = findDemoRestaurant(slug);
  const published = findDemoMenu(slug);
  return restaurant && published ? { restaurant, ...published } : null;
});

/** Links are "/menu" on the restaurant's own address and "/s/{slug}/menu" on the platform's. */
export async function siteBase(slug: string): Promise<string> {
  const host = (await headers()).get("host");
  return tenantFromHost(host, process.env.ROOT_DOMAIN || "localhost") ? "" : `/s/${slug}`;
}

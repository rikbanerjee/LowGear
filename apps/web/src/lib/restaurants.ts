import "server-only";
import {
  createPublicClient,
  findDemoRestaurant,
  getPublishedRestaurant,
  type Restaurant,
} from "@lowgear/db";
import { cache } from "react";
import { isValidSlug } from "./tenant";

export const loadRestaurant = cache(async (slug: string): Promise<Restaurant | null> => {
  if (!isValidSlug(slug)) return null;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (url && key) return getPublishedRestaurant(createPublicClient(url, key), slug);
  // Never let a misconfigured production site quietly show demo restaurants.
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set in production");
  }
  return findDemoRestaurant(slug);
});

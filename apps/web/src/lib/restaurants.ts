import "server-only";
import {
  createPublicClient,
  findDemoRestaurant,
  getPublishedRestaurant,
  type Restaurant,
} from "@lowgear/db";
import { cache } from "react";
import { supabaseConfig } from "./supabase/config";
import { isValidSlug } from "./tenant";

export const loadRestaurant = cache(async (slug: string): Promise<Restaurant | null> => {
  if (!isValidSlug(slug)) return null;
  const config = supabaseConfig();
  if (config) return getPublishedRestaurant(createPublicClient(config.url, config.key), slug);
  // Never let a misconfigured production site quietly show demo restaurants.
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set in production");
  }
  return findDemoRestaurant(slug);
});

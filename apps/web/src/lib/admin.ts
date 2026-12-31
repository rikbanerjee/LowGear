import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { supabaseConfig } from "./supabase/config";
import { createUserClient } from "./supabase/server";

export const requireUser = cache(async (next?: string) => {
  const login = next ? `/login?next=${next}` : "/login";
  if (!supabaseConfig()) redirect(login);
  const client = await createUserClient();
  const { data } = await client.auth.getClaims();
  if (!data) redirect(login);
  return { client, userId: data.claims.sub, email: data.claims.email ?? "" };
});

export async function listMyRestaurants() {
  const { client, userId } = await requireUser();
  const { data, error } = await client
    .from("restaurant_members")
    .select("role, restaurants!inner(slug, name, status)")
    .eq("user_id", userId)
    .order("created_at");
  if (error) throw new Error(`Could not load restaurants: ${error.message}`);
  return data.map((m) => ({ role: m.role, ...m.restaurants }));
}

/**
 * Goes through the membership row on purpose: published restaurants are readable by
 * everyone, so finding one by slug would not prove the user belongs to it.
 */
export const requireRestaurant = cache(async (slug: string, next?: string) => {
  const { client, userId } = await requireUser(next);
  const { data, error } = await client
    .from("restaurant_members")
    .select(
      "role, restaurants!inner(id, slug, name, status, cuisine, description, address, phone, timezone, pickup_minutes, ordering_paused, paused_until, tax_percent, menu_version, branding(style, primary_color, accent_color, headline, story, story_by, announcement, offers_catering, faqs), opening_hours(weekday, opens_at, closes_at))",
    )
    .eq("user_id", userId)
    .eq("restaurants.slug", slug)
    .maybeSingle();
  if (error) throw new Error(`Could not load restaurant: ${error.message}`);
  if (!data) notFound();
  return { client, role: data.role, canEdit: data.role !== "staff", ...data.restaurants };
});

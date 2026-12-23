import type { PublicClient } from "./client";

export interface Restaurant {
  slug: string;
  name: string;
  description: string;
  cuisine: string;
  phone: string | null;
  address: string | null;
  timezone: string;
  orderingPaused: boolean;
  primaryColor: string;
  accentColor: string;
}

export async function getPublishedRestaurant(
  client: PublicClient,
  slug: string,
): Promise<Restaurant | null> {
  const { data, error } = await client
    .from("restaurants")
    .select(
      "slug, name, description, cuisine, phone, address, timezone, ordering_paused, branding(primary_color, accent_color)",
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(`Could not load restaurant: ${error.message}`);
  if (!data) return null;
  return {
    slug: data.slug,
    name: data.name,
    description: data.description,
    cuisine: data.cuisine,
    phone: data.phone,
    address: data.address,
    timezone: data.timezone,
    orderingPaused: data.ordering_paused,
    primaryColor: data.branding?.primary_color ?? "#1f2937",
    accentColor: data.branding?.accent_color ?? "#f59e0b",
  };
}

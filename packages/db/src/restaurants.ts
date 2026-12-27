import { hoursPeriodSchema, type HoursPeriod, type SpecialHours } from "@lowgear/ordering";
import { z } from "zod";
import type { PublicClient } from "./client";

export const SITE_STYLES = ["bohemian", "coastal", "bold"] as const;
export type SiteStyle = (typeof SITE_STYLES)[number];
export const siteStyleSchema = z.enum(SITE_STYLES);

export const faqSchema = z.object({
  question: z.string().min(1).max(120),
  answer: z.string().min(1).max(300),
});
export type Faq = z.infer<typeof faqSchema>;

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  description: string;
  cuisine: string;
  phone: string | null;
  address: string | null;
  timezone: string;
  orderingPaused: boolean;
  pickupMinutes: number;
  hours: HoursPeriod[];
  specialHours: SpecialHours[];
  site: {
    style: SiteStyle;
    primaryColor: string;
    accentColor: string;
    coverUrl: string | null;
    ownerPhotoUrl: string | null;
    headline: string;
    story: string;
    storyBy: string;
    announcement: string;
    offersCatering: boolean;
    faqs: Faq[];
  };
}

/** Everything the public site shows. Admin reuses it so the preview can't drift from the site. */
export const RESTAURANT_COLUMNS =
  "id, slug, name, description, cuisine, phone, address, timezone, ordering_paused, pickup_minutes, branding(style, primary_color, accent_color, cover_url, owner_photo_url, headline, story, story_by, announcement, offers_catering, faqs), opening_hours(weekday, opens_at, closes_at), special_hours(date, opens_at, closes_at)";

interface RestaurantRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  cuisine: string;
  phone: string | null;
  address: string | null;
  timezone: string;
  ordering_paused: boolean;
  pickup_minutes: number;
  branding: {
    style: string;
    primary_color: string;
    accent_color: string;
    cover_url: string | null;
    owner_photo_url: string | null;
    headline: string;
    story: string;
    story_by: string;
    announcement: string;
    offers_catering: boolean;
    faqs: unknown;
  } | null;
  opening_hours: { weekday: number; opens_at: string; closes_at: string }[];
  special_hours: { date: string; opens_at: string | null; closes_at: string | null }[];
}

// The database sends "17:00:00".
const hhmm = (time: string) => time.slice(0, 5);

export function toRestaurant(row: RestaurantRow): Restaurant {
  const b = row.branding;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    cuisine: row.cuisine,
    phone: row.phone,
    address: row.address,
    timezone: row.timezone,
    orderingPaused: row.ordering_paused,
    pickupMinutes: row.pickup_minutes,
    hours: row.opening_hours.map((h) =>
      hoursPeriodSchema.parse({
        weekday: h.weekday,
        opens_at: hhmm(h.opens_at),
        closes_at: hhmm(h.closes_at),
      }),
    ),
    specialHours: row.special_hours.map((s) => ({
      date: s.date,
      opens_at: s.opens_at && hhmm(s.opens_at),
      closes_at: s.closes_at && hhmm(s.closes_at),
    })),
    site: {
      style: siteStyleSchema.catch("bohemian").parse(b?.style),
      primaryColor: b?.primary_color ?? "#4a1242",
      accentColor: b?.accent_color ?? "#ffb52b",
      coverUrl: b?.cover_url ?? null,
      ownerPhotoUrl: b?.owner_photo_url ?? null,
      headline: b?.headline ?? "",
      story: b?.story ?? "",
      storyBy: b?.story_by ?? "",
      announcement: b?.announcement ?? "",
      offersCatering: b?.offers_catering ?? false,
      faqs: z.array(faqSchema).catch([]).parse(b?.faqs),
    },
  };
}

export async function getPublishedRestaurant(
  client: PublicClient,
  slug: string,
): Promise<Restaurant | null> {
  const { data, error } = await client
    .from("restaurants")
    .select(RESTAURANT_COLUMNS)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(`Could not load restaurant: ${error.message}`);
  return data ? toRestaurant(data) : null;
}

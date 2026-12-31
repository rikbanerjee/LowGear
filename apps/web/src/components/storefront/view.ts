import type { Restaurant } from "@lowgear/db";
import {
  describeOpenStatus,
  clockTime,
  isSoldOut,
  openStatus,
  whyNotNow,
  type Menu,
  type MenuItem,
  type OrderingStatus,
} from "@lowgear/ordering";

/** What every page of a restaurant's site is drawn from. */
export interface SiteView {
  restaurant: Restaurant;
  menu: Menu;
  soldOut: ReadonlySet<string>;
  /** Goes in front of links. See siteBase(). */
  base: string;
  /** "Open until 9:30 PM" */
  status: string;
  orderLabel: string;
  orderDetail: string;
  /** The same as orderLabel and orderDetail, in a sentence for the slim header. */
  notice: string;
  /** Up to four dishes to lead with. */
  featured: MenuItem[];
  photos: { src: string; name: string }[];
}

export function siteView(
  {
    restaurant,
    menu,
    soldOut,
    ordering,
  }: {
    restaurant: Restaurant;
    menu: Menu;
    soldOut: ReadonlySet<string>;
    /** Null on demo data and in previews, which go by the opening hours alone. */
    ordering: OrderingStatus | null;
  },
  base: string,
  now = new Date(),
): SiteView {
  const open = openStatus(restaurant.hours, restaurant.specialHours, restaurant.timezone, now);
  const status = describeOpenStatus(open);
  const paused = ordering ? ordering.state === "paused" : restaurant.orderingPaused;
  const state = ordering?.state ?? (paused ? "paused" : open.open ? "open" : "closed");
  const canOrder = state === "open";
  const notNow = whyNotNow(
    { state, paused_until: ordering?.paused_until ?? null },
    restaurant.timezone,
  );
  const laterFrom = ordering?.asap === false ? ordering.slots[0] : undefined;
  const items = menu.categories.flatMap((c) => c.items);
  const available = items.filter((i) => !isSoldOut(i, soldOut));
  const pictured = available.filter((i) => i.photo_url);
  // Without photos, show some of everything rather than four starters.
  const spread = menu.categories.flatMap((c) => c.items.find((i) => !isSoldOut(i, soldOut)) ?? []);
  return {
    restaurant,
    menu,
    soldOut,
    base,
    status,
    orderLabel: canOrder ? "Order pickup" : "See the menu",
    orderDetail: !canOrder
      ? state === "closed"
        ? status
        : (notNow ?? status)
      : laterFrom
        ? `From ${clockTime(laterFrom, restaurant.timezone)}`
        : `About ${restaurant.pickupMinutes} min`,
    notice: !canOrder
      ? `${notNow ?? status}. You can still look around.`
      : laterFrom
        ? `Pickup from ${clockTime(laterFrom, restaurant.timezone)} today.`
        : `Pickup takes about ${restaurant.pickupMinutes} minutes.`,
    featured: (pictured.length >= 2 ? pictured : spread).slice(0, 4),
    photos: items.flatMap((i) => (i.photo_url ? [{ src: i.photo_url, name: i.name }] : [])),
  };
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;
export const mapHref = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

import type { Restaurant } from "@lowgear/db";
import {
  describeOpenStatus,
  isSoldOut,
  openStatus,
  type Menu,
  type MenuItem,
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
  /** Up to four dishes to lead with. */
  featured: MenuItem[];
  photos: { src: string; name: string }[];
}

export function siteView(
  restaurant: Restaurant,
  menu: Menu,
  soldOut: ReadonlySet<string>,
  base: string,
  now = new Date(),
): SiteView {
  const open = openStatus(restaurant.hours, restaurant.specialHours, restaurant.timezone, now);
  const status = describeOpenStatus(open);
  const canOrder = open.open && !restaurant.orderingPaused;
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
    orderDetail: restaurant.orderingPaused
      ? "Online orders are paused"
      : canOrder
        ? `About ${restaurant.pickupMinutes} min`
        : status,
    featured: (pictured.length >= 2 ? pictured : spread).slice(0, 4),
    photos: items.flatMap((i) => (i.photo_url ? [{ src: i.photo_url, name: i.name }] : [])),
  };
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;
export const mapHref = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

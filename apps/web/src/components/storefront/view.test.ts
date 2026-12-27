import { findDemoMenu, findDemoRestaurant } from "@lowgear/db";
import { expect, it } from "vitest";
import { mapHref, siteView, telHref } from "./view";

const demo = (slug: string) => {
  const restaurant = findDemoRestaurant(slug);
  const published = findDemoMenu(slug);
  if (!restaurant || !published) throw new Error(slug);
  return { restaurant, ...published };
};
const dinner = new Date("2026-12-30T00:00:00Z"); // Tuesday 7 PM in New York
const monday = new Date("2026-12-28T17:00:00Z");

it("offers ordering only while the restaurant is open and not paused", () => {
  const { restaurant, menu, soldOut } = demo("marigold-house");
  const open = siteView(restaurant, menu, soldOut, "", dinner);
  expect([open.orderLabel, open.orderDetail]).toEqual(["Order pickup", "About 25 min"]);
  const closed = siteView(restaurant, menu, soldOut, "", monday);
  expect([closed.orderLabel, closed.orderDetail]).toEqual([
    "See the menu",
    "Opens tomorrow at 11:30 AM",
  ]);
  const paused = siteView({ ...restaurant, orderingPaused: true }, menu, soldOut, "", dinner);
  expect(paused.orderDetail).toBe("Online orders are paused");
});

it("leads with pictured dishes, never a sold-out one", () => {
  const { restaurant, menu } = demo("marigold-house");
  const first = menu.categories[0]?.items[0]?.id ?? "";
  const names = siteView(restaurant, menu, new Set([first]), "").featured.map((i) => i.name);
  expect(names).toEqual(["Palak Paneer", "House Thali", "Sunday Biryani", "Samosas"]);
});

it("spreads across the menu when there are no pictures", () => {
  const { restaurant, menu, soldOut } = demo("saffron-lane");
  const names = siteView(restaurant, menu, soldOut, "").featured.map((i) => i.name);
  expect(names).toEqual(["Vegetable Samosa", "Butter Chicken", "Chicken Biryani", "Garlic Naan"]);
});

it("builds phone and map links", () => {
  expect(telHref("+1 508-555-0101")).toBe("tel:+15085550101");
  expect(mapHref("1 Demo Street, Westborough, MA")).toContain("query=1%20Demo%20Street%2C");
});

import { findDemoMenu, findDemoRestaurant } from "@lowgear/db";
import { expect, it } from "vitest";
import { mapHref, siteView, telHref } from "./view";

const demo = (slug: string) => {
  const restaurant = findDemoRestaurant(slug);
  const published = findDemoMenu(slug);
  if (!restaurant || !published) throw new Error(slug);
  return { restaurant, ordering: null, ...published };
};
const dinner = new Date("2026-12-30T00:00:00Z"); // Tuesday 7 PM in New York
const monday = new Date("2026-12-28T17:00:00Z");

it("offers ordering only while the restaurant is open and not paused", () => {
  const site = demo("marigold-house");
  const open = siteView(site, "", dinner);
  expect([open.orderLabel, open.orderDetail]).toEqual(["Order pickup", "About 25 min"]);
  const closed = siteView(site, "", monday);
  expect([closed.orderLabel, closed.orderDetail]).toEqual([
    "See the menu",
    "Opens tomorrow at 11:30 AM",
  ]);
  const paused = siteView(
    { ...site, restaurant: { ...site.restaurant, orderingPaused: true } },
    "",
    dinner,
  );
  expect(paused.orderDetail).toBe("Online orders are paused");
});

it("goes by the database once there is one", () => {
  const ordering = {
    state: "open" as const,
    asap: true,
    slots: ["2026-12-30T00:30:00Z"],
    pickup_minutes: 25,
    tax_percent: 7,
    paused_until: null,
  };
  const at = (change: object) => {
    const v = siteView(
      { ...demo("marigold-house"), ordering: { ...ordering, ...change } },
      "",
      dinner,
    );
    return [v.orderLabel, v.orderDetail];
  };
  expect(at({})).toEqual(["Order pickup", "About 25 min"]);
  expect(at({ asap: false })).toEqual(["Order pickup", "From 7:30 PM"]);
  expect(at({ state: "offline" })).toEqual(["See the menu", "Online orders are off right now"]);
});

it("leads with pictured dishes, never a sold-out one", () => {
  const site = demo("marigold-house");
  const first = site.menu.categories[0]?.items[0]?.id ?? "";
  const names = siteView({ ...site, soldOut: new Set([first]) }, "").featured.map((i) => i.name);
  expect(names).toEqual(["Palak Paneer", "House Thali", "Sunday Biryani", "Samosas"]);
});

it("spreads across the menu when there are no pictures", () => {
  const names = siteView(demo("saffron-lane"), "").featured.map((i) => i.name);
  expect(names).toEqual(["Vegetable Samosa", "Butter Chicken", "Chicken Biryani", "Garlic Naan"]);
});

it("builds phone and map links", () => {
  expect(telHref("+1 508-555-0101")).toBe("tel:+15085550101");
  expect(mapHref("1 Demo Street, Westborough, MA")).toContain("query=1%20Demo%20Street%2C");
});

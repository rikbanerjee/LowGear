import { readFileSync } from "node:fs";
import { isSoldOut } from "@lowgear/ordering";
import { expect, it } from "vitest";
import { DEMO_RESTAURANTS, findDemoMenu, findDemoRestaurant } from "./demo";
import { SITE_STYLES, toRestaurant } from "./restaurants";

const seed = readFileSync(new URL("../../../supabase/seed.sql", import.meta.url), "utf8");

it("finds demo tenants by slug only", () => {
  expect(findDemoRestaurant("maple-cafe")?.name).toBe("Maple Cafe");
  expect(findDemoRestaurant("nope")).toBeNull();
  expect(findDemoMenu("nope")).toBeNull();
});

it("stays in step with seed.sql", () => {
  for (const r of DEMO_RESTAURANTS) {
    const { headline, story, announcement, primaryColor, accentColor } = r.site;
    for (const v of [r.slug, r.name, r.description, r.phone, r.address, headline, story]) {
      expect(seed).toContain(`'${v?.replaceAll("'", "''")}'`);
    }
    for (const v of [announcement, primaryColor, accentColor]) expect(seed).toContain(`'${v}'`);
    for (const c of findDemoMenu(r.slug)?.menu.categories ?? []) {
      for (const i of c.items)
        expect(seed).toContain(`'${i.name}', '${i.description}', ${i.price_cents},`);
    }
  }
});

it("covers every style, and a sold-out dish", () => {
  expect(new Set(DEMO_RESTAURANTS.map((r) => r.site.style))).toEqual(new Set(SITE_STYLES));
  const demo = findDemoMenu("marigold-house");
  const gone = demo?.menu.categories
    .flatMap((c) => c.items)
    .filter((i) => isSoldOut(i, demo.soldOut));
  expect(gone?.map((i) => i.name)).toEqual(["Goat Curry"]);
});

it("falls back safely when site content is missing or malformed", () => {
  const row = {
    id: "1",
    slug: "x",
    name: "X",
    description: "",
    cuisine: "",
    phone: null,
    address: null,
    timezone: "America/New_York",
    ordering_paused: false,
    pickup_minutes: 25,
    branding: null,
    opening_hours: [{ weekday: 1, opens_at: "09:00:00", closes_at: "17:30:00" }],
    special_hours: [],
  };
  expect(toRestaurant(row).site.style).toBe("bohemian");
  expect(toRestaurant(row).hours).toEqual([{ weekday: 1, opens_at: "09:00", closes_at: "17:30" }]);
});

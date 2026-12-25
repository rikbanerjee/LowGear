import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ALLERGENS, DIETARY_TAGS, menuSchema } from "./menu";

// Captured from publish_menu() on the seeded database, so this checks the real shape.
const published: unknown = JSON.parse(
  readFileSync(new URL("./fixtures/saffron-lane.menu.json", import.meta.url), "utf8"),
);

it("reads what the database publishes", () => {
  const items = menuSchema.parse(published).categories.flatMap((c) => c.items);
  expect(items).toHaveLength(14);
  const biryani = items.find((i) => i.name === "Chicken Biryani");
  expect(biryani?.price_cents).toBe(1599);
  expect(biryani?.modifier_groups[0]?.options.map((o) => o.name)).toEqual([
    "Mild",
    "Medium",
    "Hot",
  ]);
});

it("keeps 'not stated' apart from 'no allergens'", () => {
  const items = menuSchema.parse(published).categories.flatMap((c) => c.items);
  expect(items.find((i) => i.name === "Goat Curry")?.allergens).toBeNull();
  expect(items.find((i) => i.name === "Chana Masala")?.allergens).toEqual([]);
});

it("uses the same tag and allergen names as the database", () => {
  const sql = readFileSync(
    new URL("../../../supabase/migrations/20261225000000_menus.sql", import.meta.url),
    "utf8",
  );
  expect(sql).toContain(`dietary_tags <@ '{${DIETARY_TAGS.join(",")}}'`);
  expect(sql).toContain(`allergens <@ '{${ALLERGENS.join(",")}}'`);
});

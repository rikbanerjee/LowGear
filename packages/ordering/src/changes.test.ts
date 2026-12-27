import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { menuChanges } from "./changes";
import { dietaryConflict } from "./conflicts";
import { menuSchema, type Menu } from "./menu";

const live = menuSchema.parse(
  JSON.parse(readFileSync(new URL("./fixtures/saffron-lane.menu.json", import.meta.url), "utf8")),
);
const edit = (change: (menu: Menu) => void) => {
  const draft = structuredClone(live);
  change(draft);
  return menuChanges(live, draft);
};
const dish = (menu: Menu, name: string) => {
  const found = menu.categories.flatMap((c) => c.items).find((i) => i.name === name);
  if (!found) throw new Error(name);
  return found;
};

it("says nothing when nothing changed", () => {
  expect(edit(() => {})).toEqual([]);
});

it("puts a slipped decimal point first and flags it", () => {
  const changes = edit((m) => {
    dish(m, "Garlic Naan").price_cents = 425;
    dish(m, "Butter Chicken").price_cents = 169;
    dish(m, "Mango Lassi").description = "New words";
  });
  expect(changes).toEqual([
    { kind: "price", name: "Butter Chicken", detail: "$16.99 to $1.69", check: true },
    { kind: "price", name: "Garlic Naan", detail: "$3.99 to $4.25", check: false },
    { kind: "edited", name: "Mango Lassi", detail: "description", check: false },
  ]);
});

it("lists an option's new price once, however many dishes share it", () => {
  const changes = edit((m) => {
    for (const i of m.categories.flatMap((c) => c.items)) {
      for (const o of i.modifier_groups.flatMap((g) => g.options)) {
        if (o.name === "Raita") o.price_cents = 300;
      }
    }
  });
  expect(changes).toEqual([
    { kind: "price", name: "Extras: Raita", detail: "$2.50 to $3.00", check: false },
  ]);
});

it("notices added, removed, moved and relabeled dishes", () => {
  const changes = edit((m) => {
    const [starters, curries] = m.categories;
    const moved = starters?.items.shift();
    if (moved) curries?.items.push(moved);
    curries?.items.shift();
    dish(m, "Goat Curry").allergens = [];
    curries?.items.push({
      ...dish(m, "Garlic Naan"),
      id: "00000000-0000-4000-8000-0000000000aa",
      name: "Oops",
      price_cents: 0,
    });
  });
  expect(changes.map((c) => [c.kind, c.name, c.detail, c.check])).toEqual([
    ["edited", "Goat Curry", "allergens", false],
    ["edited", "Vegetable Samosa", "section", false],
    ["added", "Oops", "$0.00", true],
    ["removed", "Butter Chicken", "", false],
  ]);
});

it("never misses a change, even one it has no name for", () => {
  expect(edit((m) => m.categories.reverse())).toEqual([
    { kind: "edited", name: "Sections", detail: "names or order", check: false },
  ]);
  expect(menuChanges(null, live)).toHaveLength(14);
});

it("catches labels that can't both be true", () => {
  expect(dietaryConflict(["vegetarian", "vegan"], ["wheat", "milk"])).toBe(
    "A vegan dish can't contain milk.",
  );
  expect(dietaryConflict(["gluten_free"], ["wheat"])).toBe(
    "A gluten free dish can't contain wheat.",
  );
  expect(dietaryConflict(["vegan"], null)).toBeNull();
  expect(dietaryConflict(["halal"], ["milk", "egg"])).toBeNull();
  for (const i of live.categories.flatMap((c) => c.items)) {
    expect(dietaryConflict(i.dietary_tags, i.allergens), i.name).toBeNull();
  }
});

import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { addToCart, isSoldOut, priceCart, selectionProblem, type CartLine } from "./cart";
import { menuSchema } from "./menu";

const menu = menuSchema.parse(
  JSON.parse(readFileSync(new URL("./fixtures/saffron-lane.menu.json", import.meta.url), "utf8")),
);
const items = menu.categories.flatMap((c) => c.items);
const item = (name: string) => {
  const found = items.find((i) => i.name === name);
  if (!found) throw new Error(name);
  return found;
};
const option = (dish: string, name: string) => {
  const found = item(dish)
    .modifier_groups.flatMap((g) => g.options)
    .find((o) => o.name === name);
  if (!found) throw new Error(name);
  return found.id;
};
const none = new Set<string>();
const curry = item("Butter Chicken");
const mild = option("Butter Chicken", "Mild");
const hot = option("Butter Chicken", "Hot");
const rice = option("Butter Chicken", "Basmati rice");
const line = (over: Partial<CartLine> = {}): CartLine => ({
  id: "1",
  itemId: curry.id,
  optionIds: [mild],
  quantity: 1,
  notes: "",
  ...over,
});

it("enforces required and limited choices", () => {
  expect(selectionProblem(curry, [], none)).toBe("Choose spice level");
  expect(selectionProblem(curry, [mild], none)).toBeNull();
  expect(selectionProblem(curry, [mild, hot], none)).toBe("Choose up to 1 for spice level");
  expect(selectionProblem(curry, [mild, mild], none)).toBe(
    "The choices for this dish have changed",
  );
  expect(selectionProblem(curry, [mild, item("Garlic Naan").id], none)).toBe(
    "The choices for this dish have changed",
  );
});

it("treats a dish as sold out when a required choice has nothing left", () => {
  const spice = curry.modifier_groups[0]?.options.map((o) => o.id) ?? [];
  expect(isSoldOut(curry, new Set(spice))).toBe(true);
  expect(isSoldOut(curry, new Set(spice.slice(1)))).toBe(false);
  expect(isSoldOut(curry, new Set([rice]))).toBe(false);
  expect(selectionProblem(curry, [mild, rice], new Set([rice]))).toBe("Basmati rice is sold out");
});

it("prices from the menu, options included", () => {
  const cart = priceCart(menu, none, [
    line({ optionIds: [mild, rice], quantity: 2 }),
    line({ id: "2", itemId: item("Garlic Naan").id, optionIds: [] }),
  ]);
  expect(cart).toMatchObject({ count: 3, subtotalCents: 2 * (1699 + 300) + 399, ok: true });
});

it("leaves out what can't be ordered and says so", () => {
  const cart = priceCart(menu, new Set([curry.id]), [
    line(),
    line({ id: "2", itemId: item("Garlic Naan").id, optionIds: [] }),
    line({ id: "3", itemId: "00000000-0000-4000-8000-0000000000ff" }),
  ]);
  expect(cart.lines.map((l) => l.problem)).toEqual([
    "Butter Chicken is sold out",
    null,
    "No longer on the menu",
  ]);
  expect(cart).toMatchObject({ count: 1, subtotalCents: 399, ok: false });
  expect(priceCart(menu, none, []).ok).toBe(false);
});

it("joins identical dishes and keeps different ones apart", () => {
  const two = addToCart([line({ optionIds: [mild, rice] })], line({ optionIds: [rice, mild] }));
  expect(two).toHaveLength(1);
  expect(two[0]?.quantity).toBe(2);
  expect(addToCart(two, line({ optionIds: [hot] }))).toHaveLength(2);
  expect(addToCart(two, line({ optionIds: [mild, rice], notes: "no cilantro" }))).toHaveLength(2);
  expect(addToCart([line({ quantity: 49 })], line({ quantity: 5 }))[0]?.quantity).toBe(50);
});

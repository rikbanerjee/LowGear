import { formatCents } from "./money";
import type { Menu, MenuItem } from "./menu";

export interface MenuChange {
  kind: "price" | "added" | "removed" | "edited";
  /** "Butter Chicken" or "Extras: Raita" */
  name: string;
  /** "$16.99 to $17.99", the price of a new dish, or what was edited. */
  detail: string;
  /** Worth a second look: a price that moved a lot, or a free dish. */
  check: boolean;
}

const isBigMove = (from: number, to: number) => to === 0 || to < from * 0.6 || to > from * 1.6;

type Group = MenuItem["modifier_groups"][number];

function flatten(menu: Menu) {
  const dishes = new Map<string, { item: MenuItem; section: string }>();
  const groups = new Map<string, Group>();
  for (const c of menu.categories) {
    for (const item of c.items) {
      dishes.set(item.id, { item, section: c.id });
      for (const g of item.modifier_groups) groups.set(g.id, g);
    }
  }
  return { dishes, groups };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);

/**
 * What customers would notice if the draft went live. Prices come first because a slipped
 * decimal point costs the restaurant money. Empty means the menus are the same.
 */
export function menuChanges(live: Menu | null, draft: Menu): MenuChange[] {
  const before = flatten(live ?? { currency: draft.currency, categories: [] });
  const after = flatten(draft);
  const prices: MenuChange[] = [];
  const rest: MenuChange[] = [];

  const price = (name: string, from: number, to: number) => {
    if (from === to) return;
    const detail = `${formatCents(from)} to ${formatCents(to)}`;
    prices.push({ kind: "price", name, detail, check: isBigMove(from, to) });
  };

  for (const [id, { item, section }] of after.dishes) {
    const old = before.dishes.get(id);
    if (!old) {
      const detail = formatCents(item.price_cents);
      rest.push({ kind: "added", name: item.name, detail, check: item.price_cents === 0 });
      continue;
    }
    price(item.name, old.item.price_cents, item.price_cents);
    const edits = [
      old.item.name !== item.name && `was ${old.item.name}`,
      old.item.description !== item.description && "description",
      old.item.photo_url !== item.photo_url && "photo",
      !same(old.item.dietary_tags, item.dietary_tags) && "dietary labels",
      !same(old.item.allergens, item.allergens) && "allergens",
      !same(ids(old.item.modifier_groups), ids(item.modifier_groups)) && "choices",
      old.section !== section && "section",
    ].filter((e) => e !== false);
    if (edits.length) {
      rest.push({ kind: "edited", name: item.name, detail: edits.join(", "), check: false });
    }
  }
  for (const [id, { item }] of before.dishes) {
    if (!after.dishes.has(id)) {
      rest.push({ kind: "removed", name: item.name, detail: "", check: false });
    }
  }

  // Options are shared between dishes, so each one is listed once.
  for (const [id, group] of after.groups) {
    const old = before.groups.get(id);
    if (!old) continue;
    const oldOptions = new Map(old.options.map((o) => [o.id, o]));
    for (const o of group.options) {
      const was = oldOptions.get(o.id);
      if (was) price(`${group.name}: ${o.name}`, was.price_cents, o.price_cents);
    }
    const shape = (g: Group) => [
      g.name,
      g.min_select,
      g.max_select,
      g.options.map((o) => [o.id, o.name]),
    ];
    if (!same(shape(old), shape(group))) {
      rest.push({ kind: "edited", name: group.name, detail: "options", check: false });
    }
  }

  if (live && prices.length + rest.length === 0 && !same(live, draft)) {
    rest.push({ kind: "edited", name: "Sections", detail: "names or order", check: false });
  }
  return [...prices.sort((a, b) => Number(b.check) - Number(a.check)), ...rest];
}

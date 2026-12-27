import { z } from "zod";
import type { Menu, MenuItem } from "./menu";

export const MAX_QUANTITY = 50;

export const cartLineSchema = z.object({
  id: z.string().min(1),
  itemId: z.uuid(),
  optionIds: z.array(z.uuid()),
  quantity: z.int().min(1).max(MAX_QUANTITY),
  notes: z.string().max(200),
});
export type CartLine = z.infer<typeof cartLineSchema>;

export interface PricedLine {
  line: CartLine;
  /** Null when the dish is no longer on the menu. */
  item: MenuItem | null;
  optionNames: string[];
  unitCents: number;
  totalCents: number;
  /** Why this line can't be ordered as it stands, in words for the customer. */
  problem: string | null;
}

/** Also true when a required choice has too few options left to pick from. */
export function isSoldOut(item: MenuItem, soldOut: ReadonlySet<string>): boolean {
  return (
    soldOut.has(item.id) ||
    item.modifier_groups.some(
      (g) => g.options.filter((o) => !soldOut.has(o.id)).length < g.min_select,
    )
  );
}

/** What is wrong with the chosen options, or null when the dish can be ordered. */
export function selectionProblem(
  item: MenuItem,
  optionIds: readonly string[],
  soldOut: ReadonlySet<string>,
): string | null {
  if (isSoldOut(item, soldOut)) return `${item.name} is sold out`;
  const chosen = new Set(optionIds);
  let known = 0;
  for (const group of item.modifier_groups) {
    const picked = group.options.filter((o) => chosen.has(o.id));
    known += picked.length;
    const gone = picked.find((o) => soldOut.has(o.id));
    if (gone) return `${gone.name} is sold out`;
    if (picked.length < group.min_select) {
      return group.min_select === 1
        ? `Choose ${group.name.toLowerCase()}`
        : `Choose ${group.min_select} for ${group.name.toLowerCase()}`;
    }
    if (picked.length > group.max_select) {
      return `Choose up to ${group.max_select} for ${group.name.toLowerCase()}`;
    }
  }
  return known === optionIds.length ? null : "The choices for this dish have changed";
}

/**
 * Prices a cart from the published menu. The cart never carries prices of its own, so an old
 * or edited cart can't order at an old or made-up price.
 */
export function priceCart(
  menu: Menu,
  soldOut: ReadonlySet<string>,
  lines: readonly CartLine[],
): { lines: PricedLine[]; count: number; subtotalCents: number; ok: boolean } {
  const items = new Map(menu.categories.flatMap((c) => c.items.map((i) => [i.id, i] as const)));
  const priced = lines.map((line): PricedLine => {
    const item = items.get(line.itemId) ?? null;
    if (!item) {
      const problem = "No longer on the menu";
      return { line, item, optionNames: [], unitCents: 0, totalCents: 0, problem };
    }
    const options = item.modifier_groups.flatMap((g) =>
      g.options.filter((o) => line.optionIds.includes(o.id)),
    );
    const unitCents = options.reduce((sum, o) => sum + o.price_cents, item.price_cents);
    return {
      line,
      item,
      optionNames: options.map((o) => o.name),
      unitCents,
      totalCents: unitCents * line.quantity,
      problem: selectionProblem(item, line.optionIds, soldOut),
    };
  });
  const good = priced.filter((p) => !p.problem);
  return {
    lines: priced,
    count: good.reduce((n, p) => n + p.line.quantity, 0),
    subtotalCents: good.reduce((sum, p) => sum + p.totalCents, 0),
    ok: good.length > 0 && good.length === priced.length,
  };
}

/** Adds a dish, joining it to a line with the same choices and note. */
export function addToCart(lines: readonly CartLine[], added: CartLine): CartLine[] {
  const key = (l: CartLine) => JSON.stringify([l.itemId, [...l.optionIds].sort(), l.notes]);
  const same = lines.find((l) => key(l) === key(added));
  if (!same) return [...lines, added];
  const quantity = Math.min(same.quantity + added.quantity, MAX_QUANTITY);
  return lines.map((l) => (l === same ? { ...l, quantity } : l));
}

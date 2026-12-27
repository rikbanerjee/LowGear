import type { MenuItem } from "./menu";

const label = (id: string) => id.replaceAll("_", " ");

const RULES: [MenuItem["dietary_tags"][number], NonNullable<MenuItem["allergens"]>][] = [
  ["vegan", ["milk", "egg", "fish", "shellfish"]],
  ["vegetarian", ["fish", "shellfish"]],
  ["jain", ["egg", "fish", "shellfish"]],
  ["dairy_free", ["milk"]],
  ["gluten_free", ["wheat"]],
];

/** Labels that can't both be true, such as vegan with milk. Null when they agree. */
export function dietaryConflict(
  tags: MenuItem["dietary_tags"],
  allergens: MenuItem["allergens"],
): string | null {
  for (const [tag, never] of RULES) {
    const clash = never.find((a) => allergens?.includes(a));
    if (tags.includes(tag) && clash) return `A ${label(tag)} dish can't contain ${label(clash)}.`;
  }
  return null;
}

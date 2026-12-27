import type { MenuItem } from "@lowgear/ordering";

const words = (id: string) => id.replaceAll("_", " ");
const sentence = (list: string[]) => {
  const text = list.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const dietaryText = (tags: MenuItem["dietary_tags"]) =>
  // Vegan already says vegetarian.
  sentence(tags.filter((t) => t !== "vegetarian" || !tags.includes("vegan")).map(words));

/** "Not stated" and "none" are different answers and must never read the same. */
export function allergenText(allergens: MenuItem["allergens"]): string {
  if (allergens === null) return "Allergens not listed. Ask the restaurant before ordering.";
  if (allergens.length === 0) return "No common allergens in the recipe, says the restaurant.";
  return `Contains ${allergens.map(words).join(", ")}`;
}

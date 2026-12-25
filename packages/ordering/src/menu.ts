import { z } from "zod";

export const DIETARY_TAGS = [
  "vegetarian",
  "vegan",
  "jain",
  "halal",
  "gluten_free",
  "dairy_free",
] as const;
export const ALLERGENS = [
  "milk",
  "egg",
  "fish",
  "shellfish",
  "tree_nuts",
  "peanuts",
  "wheat",
  "soy",
  "sesame",
] as const;

const cents = z.int().nonnegative();

const modifierGroup = z.object({
  id: z.uuid(),
  name: z.string(),
  min_select: z.int().nonnegative(),
  max_select: z.int().positive(),
  options: z.array(z.object({ id: z.uuid(), name: z.string(), price_cents: cents })).min(1),
});

const menuItem = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  price_cents: cents,
  photo_url: z.string().nullable(),
  dietary_tags: z.array(z.enum(DIETARY_TAGS)),
  /** null = the restaurant hasn't said. Never treat it as "no allergens". */
  allergens: z.array(z.enum(ALLERGENS)).nullable(),
  modifier_groups: z.array(modifierGroup),
});

/** The published menu, exactly as publish_menu() writes it. Site, chat and agents all read this. */
export const menuSchema = z.object({
  currency: z.string().length(3),
  categories: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      description: z.string(),
      items: z.array(menuItem).min(1),
    }),
  ),
});

export type Menu = z.infer<typeof menuSchema>;
export type MenuItem = z.infer<typeof menuItem>;

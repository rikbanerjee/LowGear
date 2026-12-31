"use server";

import {
  ALLERGENS,
  dietaryConflict,
  DIETARY_TAGS,
  formatCents,
  parsePrice,
} from "@lowgear/ordering";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRestaurant } from "@/lib/admin";
import { loadMenu, loadPublishReview, missingBeforeLaunch } from "@/lib/menu-admin";
import type { FormState } from "./actions";

const NOT_ALLOWED = "Only an owner or manager can change this.";
const FAILED = "That didn't save. Try again in a moment.";
const GONE = "Someone else changed or deleted this. Go back to the menu and look again.";
const PRICE_HELP = "Enter a price like 12.99.";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const all = (form: FormData, name: string) => form.getAll(name).map(String);

function failure(error: { code: string; message: string }): FormState {
  // P0002: the row is gone. 23503: something it points to is gone.
  if (error.code === "P0002" || error.code === "23503") return { error: GONE };
  console.error("menu save failed", error.code, error.message);
  return { error: FAILED };
}

function done(slug: string, path = "menu"): never {
  revalidatePath(`/admin/r/${slug}`, "layout");
  redirect(`/admin/r/${slug}/${path}`);
}

export async function saveSection(
  slug: string,
  id: string | null,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const r = await requireRestaurant(slug);
  if (!r.canEdit) return { error: NOT_ALLOWED };
  const name = text(form, "name");
  if (!name || name.length > 80) return { error: "Enter a name, up to 80 characters." };
  if (id === null) {
    const { data, error } = await r.client
      .from("menu_categories")
      .select("position")
      .eq("restaurant_id", r.id)
      .order("position", { ascending: false })
      .limit(1);
    if (error) return failure(error);
    const position = (data[0]?.position ?? 0) + 1;
    const added = await r.client
      .from("menu_categories")
      .insert({ restaurant_id: r.id, name, position });
    if (added.error) return failure(added.error);
  } else {
    const { data, error } = await r.client
      .from("menu_categories")
      .update({
        name,
        description: text(form, "description").slice(0, 200),
        is_active: form.get("is_active") === "on",
      })
      .eq("id", id)
      .eq("restaurant_id", r.id)
      .select("id");
    if (error) return failure(error);
    if (data.length === 0) return { error: GONE };
  }
  done(slug);
}

export async function saveDish(
  slug: string,
  id: string | null,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const r = await requireRestaurant(slug);
  if (!r.canEdit) return { error: NOT_ALLOWED };
  const price = parsePrice(text(form, "price"));
  if (price === null) return { error: PRICE_HELP };
  if (price === 0) return { error: "Enter a price above $0." };
  const dish = z
    .object({
      category_id: z.uuid("Pick a section."),
      name: z.string().min(1, "Enter a name.").max(120, "Keep the name under 120 characters."),
      description: z.string().max(500, "Keep the description under 500 characters."),
      dietary_tags: z.array(z.enum(DIETARY_TAGS)),
      allergens: z.array(z.enum(ALLERGENS)),
      group_ids: z.array(z.uuid()),
    })
    .safeParse({
      category_id: text(form, "category_id"),
      name: text(form, "name"),
      description: text(form, "description").replace(/\s+/g, " "),
      dietary_tags: all(form, "dietary_tags"),
      allergens: all(form, "allergens"),
      group_ids: all(form, "group_ids"),
    });
  if (!dish.success) return { error: dish.error.issues[0]?.message ?? FAILED };
  // Nothing ticked is "not stated". Only the owner's own tick makes it "none".
  const stated = dish.data.allergens.length > 0 || form.get("no_allergens") === "on";
  const allergens = stated ? dish.data.allergens : null;
  const conflict = dietaryConflict(dish.data.dietary_tags, allergens);
  if (conflict) return { error: conflict };
  const saved = await r.client.rpc("save_menu_item", {
    target: r.id,
    dish: { ...dish.data, allergens, price_cents: price },
    ...(id && { item: id }),
  });
  if (saved.error) return failure(saved.error);
  if (form.get("next") === "another") {
    done(slug, `menu/dish/new?section=${dish.data.category_id}&added=${saved.data}`);
  }
  done(slug);
}

export async function saveChoice(
  slug: string,
  id: string | null,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const r = await requireRestaurant(slug);
  if (!r.canEdit) return { error: NOT_ALLOWED };
  let raw: unknown;
  try {
    raw = JSON.parse(text(form, "options"));
  } catch {
    return { error: FAILED };
  }
  const rows = z
    .array(z.object({ id: z.uuid().optional(), name: z.string(), price: z.string() }))
    .safeParse(raw);
  if (!rows.success) return { error: FAILED };
  const name = text(form, "name");
  if (!name || name.length > 80) return { error: "Enter a name, up to 80 characters." };

  const options = [];
  for (const row of rows.data) {
    const option = row.name.trim();
    if (!option && !row.price.trim()) continue;
    if (!option || option.length > 80) return { error: "Every option needs a name." };
    // An empty price means it costs nothing extra.
    const cents = row.price.trim() ? parsePrice(row.price) : 0;
    if (cents === null) return { error: `Check the price of ${option}. ${PRICE_HELP}` };
    options.push({ ...(row.id && { id: row.id }), name: option, price_cents: cents });
  }
  if (options.length === 0) return { error: "Add at least one option." };
  if (options.length > 30) return { error: "Keep it to 30 options." };
  const names = options.map((o) => o.name.toLowerCase());
  const twice = options.find((o, i) => names.indexOf(o.name.toLowerCase()) !== i);
  if (twice) return { error: `${twice.name} is on the list twice.` };

  const required = form.get("required") === "on";
  const most = z.coerce.number().int().min(1).safeParse(text(form, "max_select"));
  if (!most.success || most.data > options.length) {
    return { error: `Customers can pick between 1 and ${options.length} of these.` };
  }
  const saved = await r.client.rpc("save_modifier_group", {
    target: r.id,
    choice: { name, min_select: required ? 1 : 0, max_select: most.data, options },
    ...(id && { grp: id }),
  });
  if (saved.error) return failure(saved.error);
  done(slug, "menu/choices");
}

const TABLES = {
  dish: ["menu_items", "menu"],
  section: ["menu_categories", "menu"],
  choice: ["modifier_groups", "menu/choices"],
} as const;

export async function remove(
  slug: string,
  kind: keyof typeof TABLES,
  id: string,
): Promise<FormState> {
  const r = await requireRestaurant(slug);
  if (!r.canEdit) return { error: NOT_ALLOWED };
  const [table, next] = TABLES[kind];
  const { error } = await r.client.from(table).delete().eq("id", id).eq("restaurant_id", r.id);
  if (error?.code === "23503") return { error: "Move or delete its dishes first." };
  if (error) return failure(error);
  done(slug, next);
}

/** Moves one dish or section a step, starting from the order that is saved right now. */
export async function move(
  slug: string,
  kind: "dish" | "section",
  id: string,
  step: 1 | -1,
): Promise<void> {
  const r = await requireRestaurant(slug);
  if (!r.canEdit) return;
  let ids: string[];
  if (kind === "section") {
    const { data } = await r.client
      .from("menu_categories")
      .select("id")
      .eq("restaurant_id", r.id)
      .order("position")
      .order("name");
    ids = (data ?? []).map((c) => c.id);
  } else {
    const { data: dish } = await r.client
      .from("menu_items")
      .select("category_id")
      .eq("id", id)
      .eq("restaurant_id", r.id)
      .maybeSingle();
    if (!dish) return;
    const { data } = await r.client
      .from("menu_items")
      .select("id")
      .eq("category_id", dish.category_id)
      .order("position")
      .order("name");
    ids = (data ?? []).map((i) => i.id);
  }
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return;
  ids.splice(to, 0, ...ids.splice(from, 1));
  const { error } = await r.client.rpc("reorder_menu", { target: r.id, ids });
  if (error) throw new Error(`Could not move it: ${error.message}`);
  revalidatePath(`/admin/r/${slug}`, "layout");
}

/** Live at once, without publishing. Staff may do this too. */
export async function setAvailable(
  slug: string,
  kind: "dish" | "option",
  id: string,
  available: boolean,
): Promise<boolean> {
  const { client } = await requireRestaurant(slug);
  const { error } =
    kind === "dish"
      ? await client.rpc("set_item_available", { target_item: id, available })
      : await client.rpc("set_modifier_available", { target_modifier: id, available });
  if (error) console.error("availability failed", error.code, error.message);
  revalidatePath(`/admin/r/${slug}`, "layout");
  return !error;
}

export async function setPaused(slug: string, paused: boolean): Promise<boolean> {
  const { client, id } = await requireRestaurant(slug);
  const { error } = await client.rpc("pause_ordering", { target: id, paused });
  if (error) console.error("pause failed", error.code, error.message);
  revalidatePath(`/admin/r/${slug}`, "layout");
  return !error;
}

export interface LiveDish {
  id: string;
  name: string;
  available: boolean;
  /** How many are left to sell, or null when nobody is counting. */
  portions: number | null;
}

/** For the order screen, which loads it again after every change. */
export async function listDishes(slug: string): Promise<LiveDish[]> {
  const { sections } = await loadMenu(slug);
  return sections.flatMap((s) =>
    s.menu_items.map((d) => ({
      id: d.id,
      name: d.name,
      available: d.is_available,
      portions: d.portions_left,
    })),
  );
}

/** "Only this many left". Null stops counting. */
export async function setPortions(
  slug: string,
  id: string,
  portions: number | null,
): Promise<boolean> {
  if (portions !== null && !(Number.isInteger(portions) && portions >= 0 && portions <= 999)) {
    return false;
  }
  const { client } = await requireRestaurant(slug);
  const { error } = await client.rpc("set_item_portions", {
    target_item: id,
    // The generated types don't know that this one may be null.
    portions: portions as number,
  });
  if (error) console.error("portions failed", error.code, error.message);
  revalidatePath(`/admin/r/${slug}`, "layout");
  return !error;
}

export async function publish(slug: string, _prev: FormState, form: FormData): Promise<FormState> {
  const r = await requireRestaurant(slug);
  if (!r.canEdit) return { error: NOT_ALLOWED };
  if (missingBeforeLaunch(r).length) return { error: "Finish the steps above first." };
  const review = await loadPublishReview(slug);
  if (!review.draft) return { error: "Add at least one dish first." };
  const free = review.draft.categories.flatMap((c) => c.items).find((i) => i.price_cents === 0);
  if (free) return { error: `${free.name} is priced at ${formatCents(0)}. Give it a price first.` };
  if (review.fingerprint !== form.get("fingerprint")) {
    revalidatePath(`/admin/r/${slug}`, "layout");
    return { error: "The menu changed since you opened this page. Check the list again." };
  }
  const { error } = await r.client.rpc("publish_menu", { target: r.id });
  if (error?.code === "P0001") return { error: error.message };
  if (error) return failure(error);
  done(slug, "menu?published=1");
}

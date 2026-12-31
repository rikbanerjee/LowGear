import "server-only";
import { menuChanges, menuSchema, type Menu } from "@lowgear/ordering";
import { createHash } from "node:crypto";
import { cache } from "react";
import { requireRestaurant } from "./admin";

/** The working menu, sold-out marks included. Live changes and drafts both show here. */
export const loadMenu = cache(async (slug: string) => {
  const { client, id } = await requireRestaurant(slug);
  const [sections, groups] = await Promise.all([
    client
      .from("menu_categories")
      .select(
        "id, name, description, is_active, menu_items(id, name, description, price_cents, photo_url, dietary_tags, allergens, is_available, portions_left, position, menu_item_modifier_groups(group_id, position))",
      )
      .eq("restaurant_id", id)
      .order("position")
      .order("name")
      .order("position", { referencedTable: "menu_items" })
      .order("name", { referencedTable: "menu_items" }),
    client
      .from("modifier_groups")
      .select(
        "id, name, min_select, max_select, modifiers(id, name, price_cents, is_available, position), menu_item_modifier_groups(item_id)",
      )
      .eq("restaurant_id", id)
      .order("name")
      .order("position", { referencedTable: "modifiers" }),
  ]);
  const error = sections.error ?? groups.error;
  if (error) throw new Error(`Could not load the menu: ${error.message}`);
  return { sections: sections.data ?? [], groups: groups.data ?? [] };
});

/** The menu as it would be published now, or null while there is nothing to publish. */
export const loadDraft = cache(async (slug: string): Promise<Menu | null> => {
  const { client, id } = await requireRestaurant(slug);
  const { data, error } = await client.rpc("draft_menu", { target: id });
  if (error) throw new Error(`Could not load the draft: ${error.message}`);
  const draft = menuSchema.safeParse(data);
  return draft.success && draft.data.categories.length > 0 ? draft.data : null;
});

export async function loadPublishReview(slug: string) {
  const { client, id, menu_version, status } = await requireRestaurant(slug);
  const [draft, live] = await Promise.all([
    loadDraft(slug),
    client
      .from("menu_snapshots")
      .select("data")
      .eq("restaurant_id", id)
      .eq("version", menu_version ?? 0)
      .maybeSingle(),
  ]);
  if (live.error) throw new Error(`Could not load the live menu: ${live.error.message}`);
  const published = live.data ? menuSchema.parse(live.data.data) : null;
  return {
    draft,
    isLive: status === "published",
    changes: draft ? menuChanges(published, draft) : [],
    /** Proves that what gets published is what the owner looked at. */
    fingerprint: createHash("sha256").update(JSON.stringify(draft)).digest("hex"),
  };
}

/** What customers would miss if the site went live without it. */
export function missingBeforeLaunch(r: {
  address: string | null;
  phone: string | null;
  opening_hours: unknown[];
}): { href: string; label: string }[] {
  return [
    ...(r.address && r.phone ? [] : [{ href: "details", label: "Add your address and phone" }]),
    ...(r.opening_hours.length ? [] : [{ href: "hours", label: "Add your opening hours" }]),
  ];
}

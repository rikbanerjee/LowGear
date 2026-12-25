import { menuSchema, type Menu } from "@lowgear/ordering";
import type { PublicClient } from "./client";

export interface PublishedMenu {
  version: number;
  menu: Menu;
  /** Items and options that are sold out right now. Changes without a publish. */
  soldOut: ReadonlySet<string>;
}

/** The live menu, or null if the restaurant isn't published. */
export async function getPublishedMenu(
  client: PublicClient,
  restaurantId: string,
): Promise<PublishedMenu | null> {
  const [snapshot, soldOut] = await Promise.all([
    // Newest first: visitors can only see the live version, but team members see history too.
    client
      .from("menu_snapshots")
      .select("version, data")
      .eq("restaurant_id", restaurantId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle(),
    client.rpc("sold_out_ids", { target: restaurantId }),
  ]);
  if (snapshot.error) throw new Error(`Could not load menu: ${snapshot.error.message}`);
  if (soldOut.error) throw new Error(`Could not load sold-out items: ${soldOut.error.message}`);
  if (!snapshot.data) return null;
  return {
    version: snapshot.data.version,
    menu: menuSchema.parse(snapshot.data.data),
    soldOut: new Set(soldOut.data),
  };
}

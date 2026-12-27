import { writeFileSync } from "node:fs";
import { createPublicClient } from "../src/client";
import { getPublishedMenu } from "../src/menus";
import { getPublishedRestaurant } from "../src/restaurants";

const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY first");

const client = createPublicClient(url, key);
const slugs = ["saffron-lane", "maple-cafe", "marigold-house", "tamarind-cove", "night-dough"];
const demos = [];
for (const slug of slugs) {
  const restaurant = await getPublishedRestaurant(client, slug);
  const published = restaurant && (await getPublishedMenu(client, restaurant.id));
  if (!published) throw new Error(`${slug} isn't in this database. Run pnpm db:reset first.`);
  demos.push({ restaurant, ...published, soldOut: [...published.soldOut] });
}
writeFileSync(
  new URL("../src/demo-data.json", import.meta.url),
  `${JSON.stringify(demos, null, 2)}\n`,
);

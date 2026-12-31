import { expect, type Browser, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { ROOT, signIn } from "./sign-in";

/** Straight into the test database, for setting up and for moving the clock. */
export function sql(text: string): string {
  const url = process.env.DB_URL;
  if (!url) throw new Error("DB_URL is needed to set up a kitchen");
  return execFileSync("psql", [url, "-qAt", "-v", "ON_ERROR_STOP=1", "-c", text], {
    encoding: "utf8",
  }).trim();
}

export interface Kitchen {
  slug: string;
  email: string;
  curry: string;
  naan: string;
  hot: string;
  site: (path?: string) => string;
}

/** A live restaurant that is open now, whatever time the tests run. */
export function openKitchen(): Kitchen {
  const slug = `kitchen-${randomBytes(4).toString("hex")}`;
  const [id, section, group] = [randomUUID(), randomUUID(), randomUUID()];
  const [curry, naan, mild, hot] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  sql(`
    insert into restaurants (id, slug, name, phone, address)
      values ('${id}', '${slug}', 'Test Kitchen', '+1 508-555-0177', '9 Demo Street, Westborough, MA');
    insert into branding (restaurant_id) values ('${id}');
    insert into opening_hours (restaurant_id, weekday, opens_at, closes_at)
      select '${id}', d, date_trunc('minute', now() at time zone 'America/New_York')::time - interval '2 hours',
        date_trunc('minute', now() at time zone 'America/New_York')::time + interval '10 hours'
      from generate_series(0, 6) d;
    insert into menu_categories (id, restaurant_id, name) values ('${section}', '${id}', 'Mains');
    insert into menu_items (id, restaurant_id, category_id, name, price_cents) values
      ('${curry}', '${id}', '${section}', 'Test Curry', 1699),
      ('${naan}', '${id}', '${section}', 'Test Naan', 399);
    insert into modifier_groups (id, restaurant_id, name, min_select, max_select)
      values ('${group}', '${id}', 'Spice level', 1, 1);
    insert into modifiers (id, restaurant_id, group_id, name) values
      ('${mild}', '${id}', '${group}', 'Mild'), ('${hot}', '${id}', '${group}', 'Hot');
    insert into menu_item_modifier_groups (restaurant_id, item_id, group_id)
      values ('${id}', '${curry}', '${group}');
    select private.publish_menu('${id}', null);`);
  const site = (path = "/") => `http://${slug}.localhost:3100${path}`;
  return { slug, email: `cook-${slug}@example.test`, curry, naan, hot, site };
}

/** Signs a cook in and turns the order screen on, as at the start of a shift. */
export async function startBoard(browser: Browser, kitchen: Kitchen): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const board = await context.newPage();
  await signIn(board, kitchen.email);
  sql(`insert into restaurant_members (restaurant_id, user_id, role)
    select r.id, u.id, 'staff' from restaurants r, auth.users u
    where r.slug = '${kitchen.slug}' and u.email = '${kitchen.email}'`);
  await board.goto(`${ROOT}/board/${kitchen.slug}`);
  await board.getByRole("button", { name: "Start taking orders" }).click();
  await expect(board.getByText("Taking online orders")).toBeVisible();
  return board;
}

export async function fillCart(page: Page, kitchen: Kitchen) {
  await page.goto(kitchen.site("/menu"));
  await page.getByRole("button", { name: "Add Test Curry" }).click();
  const dish = page.getByRole("dialog", { name: "Test Curry" });
  await dish.getByRole("radio", { name: "Hot" }).check();
  await dish.getByLabel("Note for the kitchen").fill("No cilantro");
  await dish.getByRole("button", { name: /^Add/ }).click();
  await page.getByRole("button", { name: "Add Test Naan" }).click();
  await page.getByRole("link", { name: /View order/ }).click();
  await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible();
}

export async function fillName(page: Page, name = "Asha Rao") {
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Mobile number").fill("(508) 555-0142");
}

export const send = (page: Page) => page.getByRole("button", { name: /^Send to the kitchen/ });

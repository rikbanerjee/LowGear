import { expect, test } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { fillCart, fillName, openKitchen, send, sql, startBoard } from "./kitchen";
import { ROOT } from "./sign-in";

test.skip(!process.env.SUPABASE_URL, "needs a local Supabase");
test.describe.configure({ timeout: 90_000 });

const placed = (slug: string) =>
  Number(
    sql(`select count(*) from orders o join restaurants r on r.id = o.restaurant_id
      where r.slug = '${slug}'`),
  );

test("an order goes from a phone to the kitchen and back", async ({ page, browser }) => {
  const kitchen = openKitchen();
  await fillCart(page, kitchen);

  // Nobody in the kitchen: nothing can be sent, and the page says so.
  await expect(page.getByText("Online orders are off right now")).toHaveCount(2);
  await expect(send(page)).toHaveCount(0);

  const board = await startBoard(browser, kitchen);
  await page.reload();
  await expect(page.getByText("Meals tax, 7%")).toBeVisible();
  await expect(send(page)).toContainText("$22.45"); // 20.98 + 1.47
  await fillName(page);
  await page.getByLabel("Mobile number").fill("555-0142");
  await send(page).click();
  await expect(page.getByText("Enter a phone number with the area code")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Asha Rao");
  await page.getByLabel("Mobile number").fill("(508) 555-0142");
  await page.getByLabel(/Anything else/).fill("Blue car");
  await send(page).click();
  await expect(page.getByRole("heading", { name: "Sent to the kitchen" })).toBeVisible();
  await expect(page).toHaveURL(/\/o\/[0-9a-f]{64}$/);

  // It shows up by itself, with everything the kitchen needs.
  const card = board.getByRole("article", { name: "New order 1, Asha Rao" });
  await expect(card).toBeVisible({ timeout: 10_000 });
  for (const text of ["1 Test Curry", "Hot", "“No cilantro”", "1 Test Naan", "“Blue car”"]) {
    await expect(card.getByText(text, { exact: false }).first()).toBeVisible();
  }
  await expect(card.getByText("$22.45, pays at pickup")).toBeVisible();
  await expect(card.getByRole("link", { name: "Call Asha Rao" })).toHaveAttribute(
    "href",
    "tel:+15085550142",
  );
  await card.getByRole("button", { name: "Accept, ready in 25 minutes" }).click();
  const cooking = board.getByRole("article", { name: "Cooking order 1, Asha Rao" });
  await expect(cooking).toBeVisible();
  await expect(page.getByRole("heading", { name: "They said yes" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/Pick it up around \d/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel this order" })).toHaveCount(0);

  // A wrong tap can be taken back.
  await cooking.getByRole("button", { name: "It's ready" }).click();
  const ready = board.getByRole("article", { name: "Ready order 1, Asha Rao" });
  await ready.getByRole("button", { name: "Not ready yet" }).click();
  await cooking.getByRole("button", { name: "It's ready" }).click();
  await expect(page.getByRole("heading", { name: "Come and get it" })).toBeVisible({
    timeout: 15_000,
  });
  await ready.getByRole("button", { name: "Paid and picked up" }).click();
  await expect(ready).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Enjoy" })).toBeVisible({ timeout: 15_000 });

  // The day adds up, and the customer can find the order again without an account.
  await board.goto(`${ROOT}/admin/r/${kitchen.slug}/orders`);
  await expect(board.getByText("$22.45")).toHaveCount(2);
  await expect(board.getByText("Paid and picked up")).toBeVisible();
  await page.goto(kitchen.site());
  await page.getByRole("link", { name: "See your order, no. 1" }).click();
  await expect(page.getByRole("heading", { name: "Enjoy" })).toBeVisible();
});

test("a lost answer never loses or doubles an order", async ({ page, browser }) => {
  const kitchen = openKitchen();
  await startBoard(browser, kitchen);
  await fillCart(page, kitchen);
  await fillName(page);

  // The order arrives, but the answer to the phone gets lost. Twice.
  let lost = 0;
  await page.route("**/order/send", async (route) => {
    if (lost++ >= 2) return route.continue();
    // Node can't look up test subdomains, so it uses the platform's own address.
    await route.fetch({ url: `${ROOT}/s/${kitchen.slug}/order/send` });
    await route.abort();
  });
  await send(page).click();
  await expect(page.getByText("Still sending. Keep this page open")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sent to the kitchen" })).toBeVisible({
    timeout: 20_000,
  });
  expect(placed(kitchen.slug)).toBe(1);

  // And when the page is closed before any answer comes back.
  await fillCart(page, kitchen);
  await fillName(page);
  await page.unroute("**/order/send");
  await page.route("**/order/send", async (route) => {
    await route.fetch({ url: `${ROOT}/s/${kitchen.slug}/order/send` });
    await route.abort();
  });
  await send(page).click();
  await expect(page.getByText("Still sending. Keep this page open")).toBeVisible();
  await page.unroute("**/order/send");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sent to the kitchen" })).toBeVisible();
  await expect(page.getByText("order no. 2")).toBeVisible();
  expect(placed(kitchen.slug)).toBe(2);
});

test("a rush of orders never sells more than there is", async ({ browser, request }) => {
  const kitchen = openKitchen();
  await startBoard(browser, kitchen);
  sql(`update menu_items set portions_left = 5 where id = '${kitchen.naan}'`);
  const order = (n: number, key = randomBytes(16).toString("hex")) =>
    request.post(`${ROOT}/s/${kitchen.slug}/order/send`, {
      data: {
        order: {
          key,
          name: `Guest ${n}`,
          phone: `508555${1000 + n}`,
          notes: "",
          pickup_time: null,
          menu_version: 1,
          total_cents: 427,
          lines: [{ item_id: kitchen.naan, option_ids: [], quantity: 1, notes: "" }],
        },
      },
    });
  const answers = await Promise.all(Array.from({ length: 20 }, (_, n) => order(n)));
  const results = (await Promise.all(answers.map((a) => a.json()))) as {
    number?: number;
    problem?: string;
  }[];
  const numbers = results.flatMap((r) => r.number ?? []).sort((a, b) => a - b);
  expect(numbers).toEqual([1, 2, 3, 4, 5]);
  expect(results.filter((r) => r.problem === "sold_out")).toHaveLength(15);
  expect(sql(`select portions_left from menu_items where id = '${kitchen.naan}'`)).toBe("0");

  // Ten copies of one order, all at the same moment, are one order.
  sql(`update menu_items set portions_left = null where id = '${kitchen.naan}'`);
  const key = randomBytes(16).toString("hex");
  const copies = await Promise.all(Array.from({ length: 10 }, () => order(50, key)));
  const tokens = await Promise.all(
    copies.map(async (c) => ((await c.json()) as { token: string }).token),
  );
  expect(new Set(tokens).size).toBe(1);
  expect(placed(kitchen.slug)).toBe(6);
});

test("the kitchen can say no, and stop selling what ran out", async ({ page, browser }) => {
  const kitchen = openKitchen();
  const board = await startBoard(browser, kitchen);
  await fillCart(page, kitchen);
  await fillName(page);
  await send(page).click();
  await board.getByRole("button", { name: "Can't make it" }).click();
  const no = board.getByRole("dialog");
  await expect(no.getByRole("button", { name: "Turn it down" })).toBeDisabled();
  await no.getByRole("radio", { name: "We ran out of something" }).check();
  await no.getByRole("checkbox", { name: "Test Curry" }).check();
  await no.getByRole("button", { name: "Turn it down" }).click();
  await expect(no).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sorry, not this time" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText("You don't owe anything.")).toBeVisible();
  await page.goto(kitchen.site("/menu"));
  await expect(page.getByText("Sold out")).toBeVisible();

  // Counting down the last few, from the same screen.
  await board.getByRole("button", { name: "Sold out", exact: true }).click();
  await board.getByRole("button", { name: "Put Test Curry back on sale" }).click();
  await board.getByLabel("How many Test Naan are left").fill("1");
  await board.getByLabel("How many Test Naan are left").press("Enter");
  await expect
    .poll(() => sql(`select portions_left from menu_items where id = '${kitchen.naan}'`))
    .toBe("1");
  await fillCart(page, kitchen);
  await page.getByRole("button", { name: "One more Test Naan" }).click();
  await fillName(page);
  await send(page).click();
  await expect(page.getByText("Only 1 Test Naan left.")).toBeVisible();
});

test("an order nobody answers is called off, and the customer knows", async ({ page, browser }) => {
  const kitchen = openKitchen();
  const board = await startBoard(browser, kitchen);
  await fillCart(page, kitchen);
  await fillName(page);
  await send(page).click();
  await expect(page.getByRole("heading", { name: "Sent to the kitchen" })).toBeVisible();
  const age = (minutes: number) =>
    sql(`update orders set created_at = now() - interval '${minutes} minutes' where restaurant_id =
      (select id from restaurants where slug = '${kitchen.slug}')`);
  age(7);
  await expect(page.getByRole("heading", { name: "Still waiting for a yes" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(board.getByText("New orders are on hold until you answer")).toBeVisible();
  age(16);
  await expect(page.getByRole("heading", { name: "This order is off" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(board.getByText("Nothing waiting.")).toBeVisible();
});

test("online orders stop when the screen goes quiet or is paused", async ({ page, browser }) => {
  const kitchen = openKitchen();
  const board = await startBoard(browser, kitchen);
  await fillCart(page, kitchen);
  await fillName(page);

  await board.getByRole("button", { name: "Pause orders" }).click();
  await board.getByRole("button", { name: "For 20 minutes" }).click();
  await expect(board.getByText(/Online orders are paused until/)).toBeVisible();
  // The page was open since before the pause, so it's the server that says no.
  await send(page).click();
  await expect(page.getByText(/Online orders are paused until/).first()).toBeVisible();
  expect(placed(kitchen.slug)).toBe(0);
  await board.getByRole("button", { name: "Turn orders on" }).click();
  await expect(board.getByText("Taking online orders")).toBeVisible();

  await board.context().setOffline(true);
  await expect(board.getByText(/No connection/)).toBeVisible({ timeout: 40_000 });
  sql(`update board_sessions set last_seen = last_seen - interval '60 seconds' where restaurant_id =
    (select id from restaurants where slug = '${kitchen.slug}')`);
  await page.reload();
  await expect(page.getByText(/Online orders are off right now/).first()).toBeVisible();
  // It comes back without anyone touching it.
  await board.context().setOffline(false);
  await expect(board.getByText("Taking online orders")).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(send(page)).toBeVisible();
});

test("a customer picks a later time, then changes their mind", async ({ page, browser }) => {
  const kitchen = openKitchen();
  const board = await startBoard(browser, kitchen);
  await fillCart(page, kitchen);
  await fillName(page);
  await page.getByText("Later today").click();
  const time = page.getByLabel("Pickup time");
  await time.selectOption({ index: 4 });
  const chosen = (await time.locator("option:checked").textContent()) ?? "";
  await send(page).click();
  await expect(board.getByRole("button", { name: `Yes, for ${chosen}` })).toBeVisible({
    timeout: 10_000,
  });
  await page.getByRole("button", { name: "Cancel this order" }).click();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByRole("heading", { name: "Order cancelled" })).toBeVisible();
  await expect(board.getByText("Nothing waiting.")).toBeVisible({ timeout: 10_000 });
});

test("a tablet signs in with the code from the email", async ({ page }) => {
  const kitchen = openKitchen();
  await page.goto(`${ROOT}/board/${kitchen.slug}`);
  await expect(page).toHaveURL(`${ROOT}/login?next=/board/${kitchen.slug}`);
  await page.getByLabel("Email").fill(kitchen.email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That code is wrong or has expired.")).toBeVisible();
  let code = "";
  await expect(async () => {
    const mail = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
    const found = await fetch(
      `${mail}/api/v1/search?query=${encodeURIComponent(`to:${kitchen.email}`)}`,
    );
    const { messages } = (await found.json()) as { messages: { ID: string }[] };
    const text = await fetch(`${mail}/api/v1/message/${messages[0]?.ID}`);
    code = /\b\d{6}\b/.exec(((await text.json()) as { Text: string }).Text)?.[0] ?? "";
    expect(code).toHaveLength(6);
  }).toPass({ timeout: 20_000 });
  sql(`insert into restaurant_members (restaurant_id, user_id, role)
    select r.id, u.id, 'staff' from restaurants r, auth.users u
    where r.slug = '${kitchen.slug}' and u.email = '${kitchen.email}'`);
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(`${ROOT}/board/${kitchen.slug}`);
  await expect(page.getByRole("button", { name: "Start taking orders" })).toBeVisible();
});

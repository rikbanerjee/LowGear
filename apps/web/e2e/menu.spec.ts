import { expect, test } from "@playwright/test";
import { ROOT, signIn } from "./sign-in";

test.skip(!process.env.SUPABASE_URL, "needs a local Supabase");

test("an owner builds, checks, publishes and changes a menu", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const id = Date.now().toString(36);
  const slug = `menu-${id}`;
  const admin = `${ROOT}/admin/r/${slug}`;
  const alert = (words: string) => page.getByRole("alert").filter({ hasText: words });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const link = (name: string | RegExp) => page.getByRole("link", { name });

  await signIn(page, `menu-${id}@example.test`);
  await page.getByLabel("Restaurant name").fill("Menu Test");
  await page.getByLabel("Your website link").fill(slug);
  await expect(page.getByText("This link is available.")).toBeVisible();
  await button("Continue").click();
  await expect(page).toHaveURL(/details/);

  await page.goto(admin);
  await link("Build your menu").click();
  await page.getByLabel("Add your first section").fill("Mains");
  await button("Add section").click();
  await expect(page.getByRole("heading", { name: "Mains" })).toBeVisible();

  // A choice, with a price that isn't one.
  await link("Choices and extras").click();
  await link("Add a choice").click();
  await page.getByLabel("Name").fill("Spice level");
  await page.getByLabel("Option 1", { exact: true }).fill("Mild");
  await page.getByLabel("Option 2", { exact: true }).fill("Extra hot");
  await page.getByLabel("Extra price for option 2").fill("0,50");
  await button("Save").click();
  await expect(alert("Check the price of Extra hot")).toBeVisible();
  await page.getByLabel("Extra price for option 2").fill("0.50");
  await button("Save").click();
  await expect(page.getByText("Customers must pick, up to 1. Not used on any dish")).toBeVisible();

  // A dish, with a mistyped price and labels that can't both be true.
  await link("Menu").click();
  await link("Add a dish to Mains").click();
  await page.getByLabel("Name").fill("Paneer Tikka");
  await page.getByLabel("Price").fill("16,99");
  await page.getByText("Vegan", { exact: true }).click();
  await page.getByText("Milk", { exact: true }).click();
  await page.getByRole("checkbox", { name: /Spice level/ }).check();
  await button("Save and add another").click();
  await expect(alert("Enter a price like 12.99.")).toBeVisible();
  await page.getByLabel("Price").fill("16.99");
  await button("Save and add another").click();
  await expect(alert("A vegan dish can't contain milk.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Spice level/ })).toBeChecked();
  await page.getByText("Vegan", { exact: true }).click();
  await button("Save and add another").click();

  await expect(page.getByText("Paneer Tikka is saved. Add the next one.")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("");
  await page.getByLabel("Name").fill("Dal");
  await page.getByLabel("Price").fill("11");
  await page.getByLabel("I checked the recipe").check();
  await button("Save dish").click();

  // It can't open without an address and hours, and nothing is public yet.
  await link("Review").click();
  await expect(page.getByRole("heading", { name: "Ready to open your site?" })).toBeVisible();
  await expect(button("Open my site")).toHaveCount(0);
  await link("Add your address and phone").click();
  await page.getByLabel("Address").fill("3 Demo Street, Westborough, MA 01581");
  await page.getByLabel("Phone").fill("508-555-0103");
  await button("Save").click();
  await expect(page).toHaveURL(admin);
  await page.goto(`${admin}/hours`);
  await button("Save").click();
  await expect(page).toHaveURL(admin);
  const visitor = await (await browser.newContext()).newPage();
  expect((await visitor.goto(`${ROOT}/s/${slug}/menu`))?.status()).toBe(404);

  await page.goto(`${admin}/menu/publish`);
  await button("Open my site").click();
  await expect(page.getByText("Your menu is live.")).toBeVisible();
  await visitor.goto(`${ROOT}/s/${slug}/menu`);
  await expect(visitor.getByText("$16.99")).toBeVisible();
  await expect(visitor.getByText("Contains milk")).toBeVisible();

  // A slipped decimal point is caught before customers see it.
  await link("Paneer Tikka").click();
  await expect(page.getByLabel("Price")).toHaveValue("16.99");
  await page.getByLabel("Price").fill("1.69");
  await button("Save dish").click();
  await expect(page.getByText("1 change isn't live yet")).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText("$16.99")).toBeVisible();
  await link("Review").click();
  await expect(page.getByText("One price moved a lot.")).toBeVisible();
  await expect(page.getByText("$16.99 to $1.69")).toBeVisible();

  // Changing the menu elsewhere means looking at the list again.
  const second = await page.context().newPage();
  await second.goto(`${admin}/menu`);
  await second.getByRole("link", { name: "Paneer Tikka" }).click();
  await second.getByLabel("Price").fill("17.99");
  await second.getByRole("button", { name: "Save dish" }).click();
  await expect(second).toHaveURL(`${admin}/menu`);
  await button("Publish these changes").click();
  await expect(alert("The menu changed since you opened this page.")).toBeVisible();
  await expect(page.getByText("$16.99 to $17.99")).toBeVisible();
  await button("Publish these changes").click();
  await expect(page.getByText("Your menu is live.")).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText("$17.99")).toBeVisible();

  // Sold out is live without publishing.
  await page.getByRole("switch", { name: "Dal is on sale" }).click();
  await expect(page.getByRole("switch", { name: "Dal is on sale" })).not.toBeChecked();
  await expect(page.getByText("isn't live yet")).toHaveCount(0);
  await expect(async () => {
    await visitor.reload();
    await expect(visitor.getByRole("button", { name: "Add Dal" })).toHaveCount(0, { timeout: 500 });
  }).toPass();
  await expect(visitor.getByText("Sold out")).toBeVisible();

  // Order, then delete. The deleted dish stops selling before the next publish.
  await link("Change the order").click();
  await page.getByRole("button", { name: "Move Dal up" }).click();
  await expect(page.getByRole("button", { name: "Move Dal up" })).toBeDisabled();
  await expect(page.getByText("1 change isn't live yet")).toBeVisible();
  await link("Done moving").click();
  await link("Paneer Tikka").click();
  await button("Delete this dish").click();
  await button("Yes, delete").click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(link("Paneer Tikka")).toHaveCount(0);
  await visitor.reload();
  await expect(visitor.getByRole("button", { name: /^Add/ })).toHaveCount(0);

  // A section with dishes in it can't disappear by accident.
  await link("Edit Mains").click();
  await button("Delete this section").click();
  await button("Yes, delete").click();
  await expect(alert("Move or delete its dishes first.")).toBeVisible();

  // Pausing reaches the site too.
  await page.goto(admin);
  await page.getByRole("switch", { name: "Online orders" }).click();
  await expect(page.getByText("Online orders are paused")).toBeVisible();
  await visitor.goto(`${ROOT}/s/${slug}`);
  await expect(visitor.getByText("Online orders are paused")).toBeVisible();

  // Another owner sees none of it.
  const other = await (await browser.newContext()).newPage();
  await signIn(other, `rival-${id}@example.test`);
  for (const path of ["menu", "menu/choices", "menu/publish", "menu/dish/new"]) {
    expect((await other.goto(`${admin}/${path}`))?.status(), path).toBe(404);
  }
});

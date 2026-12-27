import { expect, test } from "@playwright/test";

const at = (path = "/") => `http://marigold-house.localhost:3100${path}`;

test("a customer builds an order with required choices", async ({ page }) => {
  await page.goto(at());
  await page
    .getByRole("link", { name: /Order pickup|See the menu/ })
    .first()
    .click();
  await expect(page).toHaveURL(at("/menu"));

  // A dish with a required choice can't be added without it.
  await page.getByRole("button", { name: "Add Butter Chicken" }).click();
  const dish = page.getByRole("dialog", { name: "Butter Chicken" });
  await expect(dish.getByText("Contains milk, tree nuts")).toBeVisible();
  await dish.getByRole("button", { name: "Add $16.99" }).click();
  await expect(dish.getByRole("alert")).toHaveText("Choose spice level");
  await dish.getByRole("radio", { name: "Hot" }).check();
  await dish.getByRole("checkbox", { name: /Raita/ }).check();
  await dish.getByRole("button", { name: "One more Butter Chicken" }).click();
  await dish.getByLabel("Note for the kitchen").fill("No cilantro");
  await dish.getByRole("button", { name: "Add $38.98" }).click();
  await expect(dish).toHaveCount(0);

  // One without choices goes straight in.
  await page.getByRole("button", { name: "Add Garlic Naan" }).click();
  await expect(page.getByRole("link", { name: /View order/ })).toContainText("$42.97");

  // The order is still there after a reload.
  await page.reload();
  await page.getByRole("link", { name: /View order/ }).click();
  await expect(page).toHaveURL(at("/order"));
  await expect(page.getByText("Hot, Raita")).toBeVisible();
  await expect(page.getByText("“No cilantro”")).toBeVisible();
  await page.getByRole("button", { name: "Remove Garlic Naan" }).click();
  await expect(page.getByText("$38.98")).toHaveCount(2);

  // Nobody should think this was sent.
  await expect(page.getByText("This order hasn't been sent to the restaurant.")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Call/ })).toHaveAttribute(
    "href",
    "tel:+15085550103",
  );
});

test("a sold-out dish can be read about but not ordered", async ({ page }) => {
  await page.goto(at("/menu"));
  await expect(page.getByRole("button", { name: "Add Goat Curry" })).toHaveCount(0);
  await page.getByRole("button", { name: /^Goat Curry/ }).click();
  const dish = page.getByRole("dialog", { name: "Goat Curry" });
  await expect(dish.getByText("Sold out right now")).toBeVisible();
  await expect(dish.getByText(/Allergens not listed/)).toBeVisible();
  await dish.getByRole("button", { name: "Close" }).click();
  await expect(dish).toHaveCount(0);
});

test("an old or broken saved order never crashes the site", async ({ page }) => {
  await page.goto(at("/menu"));
  const save = (value: string) =>
    page.evaluate((v) => localStorage.setItem("lowgear-cart-marigold-house", v), value);
  await save("{not json");
  await page.goto(at("/order"));
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
  await save(
    JSON.stringify([
      {
        id: "old",
        itemId: "00000000-0000-4000-8000-0000000000ff",
        optionIds: [],
        quantity: 2,
        notes: "",
      },
    ]),
  );
  await page.goto(at("/order"));
  await expect(page.getByText("No longer on the menu")).toBeVisible();
  await page.getByRole("button", { name: "Remove This dish" }).click();
  await expect(page.getByText("Nothing here yet.")).toBeVisible();
});

test("the menu can be read without JavaScript", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto(at("/menu"));
  await expect(page.getByText("Tandoor chicken in creamy tomato sauce.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Drinks" })).toHaveAttribute("href", /^#/);
});

test("nothing spills off the side of a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const slug of ["marigold-house", "tamarind-cove", "night-dough", "saffron-lane"]) {
    for (const path of ["/", "/menu", "/order"]) {
      await page.goto(`http://${slug}.localhost:3100${path}`);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra, `${slug}${path}`).toBe(0);
    }
  }
});

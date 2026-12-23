import { expect, test } from "@playwright/test";

const at = (host: string, path = "/") => `http://${host}:3100${path}`;

test("each subdomain shows its own restaurant and color", async ({ page }) => {
  await page.goto(at("saffron-lane.localhost"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Saffron Lane");
  await expect(page.locator("header")).toHaveCSS("background-color", "rgb(122, 31, 31)");

  await page.goto(at("maple-cafe.localhost"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Maple Cafe");
  await expect(page.locator("header")).toHaveCSS("background-color", "rgb(245, 213, 101)");
  await expect(page.getByText("Saffron Lane")).toHaveCount(0);
});

test("one tenant's domain can't serve another tenant's page", async ({ page }) => {
  const res = await page.goto(at("maple-cafe.localhost", "/s/saffron-lane"));
  expect(res?.status()).toBe(404);
});

test("unknown restaurants get a friendly 404", async ({ page }) => {
  const res = await page.goto(at("no-such-place.localhost"));
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn't find that page");
});

test("root domain shows the platform page", async ({ page }) => {
  await page.goto(at("localhost"));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("LowGear");
});

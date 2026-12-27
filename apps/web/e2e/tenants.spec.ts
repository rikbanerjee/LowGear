import { expect, test } from "@playwright/test";

const at = (host: string, path = "/") => `http://${host}:3100${path}`;

test("each subdomain shows its own restaurant in its own style", async ({ page }) => {
  const look = () =>
    page.locator(".site").evaluate((el) => {
      const heading = el.querySelector("h1");
      return {
        ground: getComputedStyle(el).getPropertyValue("--ground"),
        font: heading ? getComputedStyle(heading).fontFamily : "",
      };
    });
  await page.goto(at("saffron-lane.localhost"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Saffron Lane");
  expect(await look()).toMatchObject({ ground: "#7a1f1f", font: expect.stringContaining("Yatra") });

  await page.goto(at("maple-cafe.localhost"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Maple Cafe");
  expect(await look()).toMatchObject({
    ground: "#f5d565",
    font: expect.stringContaining("Shrikhand"),
  });
  await expect(page.getByText("Saffron Lane")).toHaveCount(0);

  await page.goto(at("night-dough.localhost"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Night Dough");
  expect((await look()).font).toContain("Unbounded");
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

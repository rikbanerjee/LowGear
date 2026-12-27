import { expect, test, type Page } from "@playwright/test";

const MAIL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const ROOT = "http://localhost:3100";

test.skip(!process.env.SUPABASE_URL, "needs a local Supabase");

async function linkFor(email: string): Promise<string> {
  let link = "";
  await expect(async () => {
    const found = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const { messages } = (await found.json()) as { messages: { ID: string }[] };
    expect(messages.length).toBeGreaterThan(0);
    const mail = await fetch(`${MAIL}/api/v1/message/${messages[0]?.ID}`);
    const { Text } = (await mail.json()) as { Text: string };
    link = /https?:\/\/\S+token_hash=[\w-]+/.exec(Text)?.[0] ?? "";
    expect(link).toContain(`${ROOT}/auth/confirm`);
  }).toPass({ timeout: 30_000 });
  return link;
}

async function signIn(page: Page, email: string) {
  await page.goto(`${ROOT}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  const link = await linkFor(email);
  await page.goto(link);
  await page.getByRole("button", { name: "Finish signing in" }).click();
  await expect(page).toHaveURL(/\/admin/);
  return link;
}

test("an owner signs up and sets up a restaurant", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const id = Date.now().toString(36);
  const slug = `testaurant-${id}`;

  await page.goto(`${ROOT}/admin`);
  await expect(page).toHaveURL(`${ROOT}/login`);
  const link = await signIn(page, `owner-${id}@example.test`);
  await expect(page).toHaveURL(`${ROOT}/admin/new`);

  // Taken and reserved links are caught before saving.
  await page.getByLabel("Restaurant name").fill(`Testaurant ${id}`);
  await expect(page.getByLabel("Your website link")).toHaveValue(slug);
  await expect(page.getByText("This link is available.")).toBeVisible();
  await page.getByLabel("Your website link").fill("saffron-lane");
  await expect(page.getByText("This link is taken.")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "taken" })).toBeVisible();
  await page.getByLabel("Your website link").fill(slug);
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Where to find you" })).toBeVisible();
  await page.getByLabel("Address").fill("3 Demo Street, Westborough, MA 01581");
  await page.getByLabel("Phone").fill("call me maybe");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter a valid phone number.")).toBeVisible();
  await expect(page.getByLabel("Address")).toHaveValue("3 Demo Street, Westborough, MA 01581");
  await page.getByLabel("Phone").fill("508-555-0103");
  await page.getByLabel("Time zone").selectOption("America/Chicago");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Opening hours" })).toBeVisible();
  await page.getByRole("button", { name: "Close between lunch and dinner" }).first().click();
  await page.getByRole("button", { name: "Use for every day" }).click();
  await page.getByRole("checkbox", { name: "Tuesday" }).uncheck();
  await page.getByLabel("Monday closes", { exact: true }).fill("18:00");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Monday's hours overlap")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Tuesday" })).not.toBeChecked();
  await page.getByLabel("Monday closes", { exact: true }).fill("14:00");
  await page.getByRole("button", { name: "Continue" }).click();

  // The preview follows each choice before anything is saved.
  await expect(page.getByRole("heading", { name: "Pick your look" })).toBeVisible();
  const preview = page.frameLocator("iframe");
  await expect(preview.getByText("Sample dishes, until your menu is in")).toBeVisible();
  await expect(preview.getByText("Butter Chicken")).toBeVisible();
  await page.getByRole("button", { name: /^Testaurant.*Bold/ }).click();
  await expect(preview.getByText("Hot Honey Pepperoni")).toBeVisible();
  await page.getByRole("button", { name: "Electric" }).click();
  await expect(preview.locator(".site")).toHaveAttribute("style", /--ground:\s*#5b3df5/);
  await page.getByRole("button", { name: "Finish" }).click();

  await expect(page.getByRole("heading", { name: `Testaurant ${id}` })).toBeVisible();
  await expect(page.getByText("Not finished")).toHaveCount(1);

  await page.getByRole("link", { name: "Edit home page words" }).click();
  await page.getByLabel("Headline").fill("Come hungry, leave slower");
  await page.getByLabel("In your own words").fill("My uncle's recipes.\nMy aunt's temper.");
  await page.getByLabel("Usual pickup time, in minutes").fill("35");
  await page.getByLabel("Question 1").fill("Do you do lunch?");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Every question needs an answer")).toBeVisible();
  await expect(page.getByLabel("Headline")).toHaveValue("Come hungry, leave slower");
  await page.getByLabel("Answer 1").fill("Every day but Tuesday.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: `Testaurant ${id}` })).toBeVisible();
  await expect(page.getByText("Not finished")).toHaveCount(0);

  await page.goto(`${ROOT}/preview/${slug}`);
  await expect(page.getByText("Come hungry, leave slower")).toBeVisible();
  await expect(page.getByText("My uncle's recipes. My aunt's temper.")).toBeVisible();
  await expect(page.locator(".site")).toHaveAttribute("style", /--ground:\s*#5b3df5/);
  await page.goto(`${ROOT}/admin/r/${slug}`);

  // It was really saved.
  await page.getByRole("link", { name: "Edit opening hours" }).click();
  await expect(page.getByLabel("Monday closes", { exact: true })).toHaveValue("14:00");
  await expect(page.getByLabel("Monday opens again")).toHaveValue("17:00");
  await expect(page.getByRole("checkbox", { name: "Tuesday" })).not.toBeChecked();
  await page.goto(`${ROOT}/admin/r/${slug}/details`);
  await expect(page.getByLabel("Time zone")).toHaveValue("America/Chicago");

  // Still private, and closed to other accounts.
  const draft = await page.request.get(`${ROOT}/s/${slug}`);
  expect(draft.status()).toBe(404);
  const other = await (await browser.newContext()).newPage();
  await signIn(other, `other-${id}@example.test`);
  for (const path of [slug, `${slug}/details`, "saffron-lane"]) {
    expect((await other.goto(`${ROOT}/admin/r/${path}`))?.status()).toBe(404);
  }
  expect((await other.goto(`${ROOT}/preview/${slug}`))?.status()).toBe(404);

  // Sign out ends the session, and the email link can't be used twice.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(`${ROOT}/login`);
  await page.goto(`${ROOT}/admin/r/${slug}`);
  await expect(page).toHaveURL(`${ROOT}/login`);
  await page.goto(link);
  await page.getByRole("button", { name: "Finish signing in" }).click();
  await expect(page.getByText("expired or was already used")).toBeVisible();
});

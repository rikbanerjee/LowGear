import { expect, type Page } from "@playwright/test";

const MAIL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
export const ROOT = "http://localhost:3100";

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

export async function signIn(page: Page, email: string) {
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

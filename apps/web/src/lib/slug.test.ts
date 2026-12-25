import { expect, it } from "vitest";
import { suggestSlug } from "./slug";
import { isValidSlug } from "./tenant";

it.each([
  ["Jay's Café & Grill", "jays-cafe-grill"],
  ["  Mitti   Chulha ", "mitti-chulha"],
  ["!!!", ""],
])("%s -> %s", (name, slug) => expect(suggestSlug(name)).toBe(slug));

it("never ends on a dash after cutting a long name", () => {
  expect(
    isValidSlug(suggestSlug("The Very Long Restaurant Name Of Shrewsbury Massachusetts")),
  ).toBe(true);
});

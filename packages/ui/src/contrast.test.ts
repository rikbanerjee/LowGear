import { expect, it } from "vitest";
import { readableTextOn } from "./contrast";

it("picks the more readable text color", () => {
  expect(readableTextOn("#7a1f1f")).toBe("#ffffff");
  expect(readableTextOn("#f5d565")).toBe("#000000");
});
it("rejects anything that is not #rrggbb", () => {
  expect(() => readableTextOn("red")).toThrow();
});

import { expect, it } from "vitest";
import { contrast, mix, readable, readableTextOn } from "./contrast";

it("picks the more readable text color", () => {
  expect(readableTextOn("#7a1f1f")).toBe("#ffffff");
  expect(readableTextOn("#f5d565")).toBe("#000000");
});

it("rejects anything that is not #rrggbb", () => {
  expect(() => readableTextOn("red")).toThrow();
  expect(() => mix("#fff", "#000000", 0.5)).toThrow();
});

it("measures and mixes", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
  expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
});

it("only changes a color when it has to", () => {
  expect(readable("#ffb52b", "#4a1242")).toBe("#ffb52b");
  const fixed = readable("#ffb52b", "#ffffff");
  expect(fixed).not.toBe("#ffb52b");
  expect(contrast(fixed, "#ffffff")).toBeGreaterThanOrEqual(4.5);
});

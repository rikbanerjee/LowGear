import { expect, it } from "vitest";
import { parsePrice, priceInput } from "./money";

it("reads prices the way people type them", () => {
  for (const [typed, cents] of [
    ["16.99", 1699],
    ["$16.99", 1699],
    [" 16 ", 1600],
    ["16.5", 1650],
    [".75", 75],
    ["0", 0],
    ["1,200.50", 120050],
    ["10000", 1000000],
  ] as const) {
    expect(parsePrice(typed), typed).toBe(cents);
  }
});

it("refuses anything unclear instead of guessing", () => {
  for (const typed of ["", "$", ".", "16,99", "16.999", "-5", "1e3", "12-14", "10000.01", "MP"]) {
    expect(parsePrice(typed), typed).toBeNull();
  }
});

it("puts every cent back exactly", () => {
  for (let cents = 0; cents <= 3000; cents++) expect(parsePrice(priceInput(cents))).toBe(cents);
});

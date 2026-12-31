import { describe, expect, it } from "vitest";
import {
  clockTime,
  formatCents,
  placeProblem,
  placeResultSchema,
  taxCents,
  whyNotNow,
} from "./index";

describe("formatCents", () => {
  it("formats integer cents", () => {
    expect(formatCents(1299)).toBe("$12.99");
    expect(formatCents(0)).toBe("$0.00");
  });
  it("refuses fractional cents", () => {
    expect(() => formatCents(12.99)).toThrow(RangeError);
  });
});

describe("taxCents", () => {
  it("rounds a half cent up, like the database", () => {
    expect(taxCents(3898, 7)).toBe(273);
    expect(taxCents(50, 7)).toBe(4); // 3.5
    expect(taxCents(150, 7)).toBe(11); // 10.5
    expect(taxCents(1000, 6.25)).toBe(63); // 62.5
    expect(taxCents(1000, 8.875)).toBe(89); // 88.75
    expect(taxCents(1000, 0)).toBe(0);
  });
});

describe("clockTime", () => {
  it("uses the restaurant's clock", () => {
    expect(clockTime("2026-12-30T23:55:00Z", "America/New_York")).toBe("6:55 PM");
    expect(clockTime("2026-12-30T05:00:00Z", "America/New_York")).toBe("12 AM");
  });
});

describe("whyNotNow", () => {
  it("says nothing while orders are open, and when a pause ends", () => {
    const zone = "America/New_York";
    expect(whyNotNow({ state: "open", paused_until: null }, zone)).toBeNull();
    expect(whyNotNow({ state: "paused", paused_until: "2026-12-30T23:55:00Z" }, zone)).toBe(
      "Online orders are paused until 6:55 PM",
    );
  });
});

describe("placeProblem", () => {
  it("names the dish that is in the way", () => {
    expect(placeProblem({ problem: "not_enough", about: "Naan", left: 2 })).toContain(
      "Only 2 Naan",
    );
  });
  it("never treats an answer it can't read as an order", () => {
    expect(placeResultSchema.safeParse({ token: "short", number: 1, same: true }).success).toBe(
      false,
    );
    expect(placeResultSchema.safeParse(null).success).toBe(false);
  });
});

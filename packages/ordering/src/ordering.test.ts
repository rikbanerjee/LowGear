import { describe, expect, it } from "vitest";
import { canTransition, formatCents } from "./index";

describe("formatCents", () => {
  it("formats integer cents", () => {
    expect(formatCents(1299)).toBe("$12.99");
    expect(formatCents(0)).toBe("$0.00");
  });
  it("refuses fractional cents", () => {
    expect(() => formatCents(12.99)).toThrow(RangeError);
  });
});

describe("canTransition", () => {
  it("follows the lifecycle", () => {
    expect(canTransition("pending", "accepted")).toBe(true);
    expect(canTransition("preparing", "ready")).toBe(true);
  });
  it("blocks skips and reopening", () => {
    expect(canTransition("pending", "ready")).toBe(false);
    expect(canTransition("completed", "pending")).toBe(false);
  });
});

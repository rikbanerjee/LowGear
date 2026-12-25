import { expect, it } from "vitest";
import { findOverlap, hoursPeriodSchema } from "./hours";

const p = (weekday: number, opens_at: string, closes_at: string) => ({
  weekday,
  opens_at,
  closes_at,
});

it("allows split, back-to-back and late-night hours", () => {
  expect(findOverlap([p(1, "11:30", "14:30"), p(1, "17:00", "21:30")])).toBeNull();
  expect(findOverlap([p(1, "11:00", "14:00"), p(1, "14:00", "21:00")])).toBeNull();
  expect(findOverlap([p(5, "17:00", "02:00"), p(6, "11:00", "02:00")])).toBeNull();
  expect(findOverlap([p(1, "11:00", "10:00")])).toBeNull();
  expect(findOverlap([])).toBeNull();
});

it("finds overlaps, including past midnight and across the week's end", () => {
  expect(findOverlap([p(1, "17:00", "21:00"), p(1, "11:00", "18:00")])).toBe(1);
  expect(findOverlap([p(5, "17:00", "02:00"), p(6, "01:00", "10:00")])).toBe(5);
  expect(findOverlap([p(6, "17:00", "03:00"), p(0, "02:00", "10:00")])).toBe(6);
});

it("rejects bad times", () => {
  expect(hoursPeriodSchema.safeParse(p(1, "9:00", "17:00")).success).toBe(false);
  expect(hoursPeriodSchema.safeParse(p(1, "24:00", "17:00")).success).toBe(false);
  expect(hoursPeriodSchema.safeParse(p(1, "09:00", "09:00")).success).toBe(false);
});

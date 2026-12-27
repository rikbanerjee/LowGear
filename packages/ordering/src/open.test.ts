import { expect, it } from "vitest";
import { describeOpenStatus, formatTime, openStatus, summarizeWeek } from "./open";

const NY = "America/New_York";
const day = (weekday: number, opens_at: string, closes_at: string) => ({
  weekday,
  opens_at,
  closes_at,
});
// Closed Monday, split lunch and dinner on Tuesday, late night on Saturday.
const week = [
  day(2, "11:30", "14:30"),
  day(2, "17:00", "21:30"),
  day(6, "17:00", "01:00"),
  day(0, "12:00", "20:00"),
];
const say = (iso: string, special: Parameters<typeof openStatus>[1] = [], hours = week) =>
  describeOpenStatus(openStatus(hours, special, NY, new Date(iso)));

it("follows split hours on the restaurant's clock", () => {
  // Tuesday 2026-12-29, New York is UTC-5
  expect(say("2026-12-29T16:29:00Z")).toBe("Opens at 11:30 AM");
  expect(say("2026-12-29T16:30:00Z")).toBe("Open until 2:30 PM");
  expect(say("2026-12-29T19:30:00Z")).toBe("Opens at 5 PM");
  expect(say("2026-12-30T01:00:00Z")).toBe("Open until 9:30 PM");
  expect(say("2026-12-30T02:30:00Z")).toBe("Opens Saturday at 5 PM");
});

it("stays open past midnight and closes on time", () => {
  expect(say("2026-12-27T05:30:00Z")).toBe("Open until 1 AM"); // Sunday 12:30 AM
  expect(say("2026-12-27T06:00:00Z")).toBe("Opens at 12 PM"); // Sunday 1:00 AM
});

it("lets special hours replace the week", () => {
  const closed = { date: "2026-12-29", opens_at: null, closes_at: null };
  expect(say("2026-12-29T17:00:00Z", [closed])).toBe("Opens Saturday at 5 PM");
  const short = { date: "2026-12-28", opens_at: "10:00", closes_at: "12:00" };
  expect(say("2026-12-28T16:00:00Z", [short])).toBe("Open until 12 PM");
  expect(say("2026-12-28T04:00:00Z", [short])).toBe("Opens tomorrow at 10 AM");
});

it("uses the right offset in summer and on the day clocks change", () => {
  expect(say("2026-07-07T15:30:00Z")).toBe("Open until 2:30 PM"); // Tuesday, UTC-4
  // Sunday 2026-03-08: 12:00 local is already UTC-4
  expect(say("2026-03-08T16:00:00Z")).toBe("Open until 8 PM");
});

it("copes with no hours at all and finds the same day next week", () => {
  expect(say("2026-12-29T16:30:00Z", [], [])).toBe("Closed for now");
  expect(say("2026-12-29T20:00:00Z", [], [day(2, "09:00", "10:00")])).toBe("Opens Tuesday at 9 AM");
});

it("sums up the week", () => {
  expect(summarizeWeek(week)).toEqual([
    { days: "Mon", hours: null },
    { days: "Tue", hours: "11:30 AM to 2:30 PM, 5 PM to 9:30 PM" },
    { days: "Wed to Fri", hours: null },
    { days: "Sat", hours: "5 PM to 1 AM" },
    { days: "Sun", hours: "12 PM to 8 PM" },
  ]);
  expect(summarizeWeek([0, 1, 2, 3, 4, 5, 6].map((d) => day(d, "07:00", "15:00")))).toEqual([
    { days: "Every day", hours: "7 AM to 3 PM" },
  ]);
  expect(formatTime("00:15")).toBe("12:15 AM");
});

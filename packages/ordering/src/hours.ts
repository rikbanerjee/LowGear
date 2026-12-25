import { z } from "zod";

export const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time");

/** closes_at earlier than opens_at means closing after midnight. */
export const hoursPeriodSchema = z
  .object({ weekday: z.int().min(0).max(6), opens_at: time, closes_at: time })
  .refine((p) => p.opens_at !== p.closes_at, "Opening and closing times can't be the same");

export type HoursPeriod = z.infer<typeof hoursPeriodSchema>;

const DAY = 24 * 60;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** The weekday whose hours run into the next period, or null. Handles Saturday into Sunday. */
export function findOverlap(periods: readonly HoursPeriod[]): number | null {
  const spans = periods
    .map((p) => {
      const start = p.weekday * DAY + minutes(p.opens_at);
      const length = (minutes(p.closes_at) - minutes(p.opens_at) + DAY) % DAY;
      return { weekday: p.weekday, start, end: start + length };
    })
    .sort((a, b) => a.start - b.start);
  for (const [i, span] of spans.entries()) {
    const following = spans[i + 1];
    const nextStart = following ? following.start : (spans[0]?.start ?? 0) + 7 * DAY;
    if (spans.length > 1 && span.end > nextStart) return span.weekday;
  }
  return null;
}

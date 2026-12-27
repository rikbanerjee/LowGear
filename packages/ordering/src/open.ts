import { WEEKDAYS, type HoursPeriod } from "./hours";

/** Replaces the weekly hours on one date. Both times null means closed that day. */
export interface SpecialHours {
  date: string;
  opens_at: string | null;
  closes_at: string | null;
}

export type OpenStatus =
  | { open: true; closesAt: string }
  /** next is null when nothing is open in the coming week. */
  | { open: false; next: { inDays: number; weekday: number; at: string } | null };

const DAY = 24 * 60;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function localNow(now: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minute: minutes(`${parts.hour}:${parts.minute}`),
  };
}

function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return { date: d.toISOString().slice(0, 10), weekday: d.getUTCDay() };
}

/** Whether the restaurant is open, judged on its own clock and not the visitor's. */
export function openStatus(
  weekly: readonly HoursPeriod[],
  special: readonly SpecialHours[],
  timeZone: string,
  now: Date,
): OpenStatus {
  const { date, minute } = localNow(now, timeZone);
  const on = (offset: number) => {
    const day = addDays(date, offset);
    const overrides = special.filter((s) => s.date === day.date);
    const periods = overrides.length
      ? overrides.flatMap((s) =>
          s.opens_at && s.closes_at ? [{ opens_at: s.opens_at, closes_at: s.closes_at }] : [],
        )
      : weekly.filter((p) => p.weekday === day.weekday);
    return { ...day, periods };
  };

  // Yesterday counts too: Friday 5 PM to 1 AM is still open on Saturday at 12:30 AM.
  for (const offset of [-1, 0]) {
    for (const p of on(offset).periods) {
      const start = offset * DAY + minutes(p.opens_at);
      const end = start + ((minutes(p.closes_at) - minutes(p.opens_at) + DAY) % DAY);
      if (minute >= start && minute < end) return { open: true, closesAt: p.closes_at };
    }
  }
  for (let inDays = 0; inDays <= 7; inDays++) {
    const { weekday, periods } = on(inDays);
    const at = periods
      .map((p) => p.opens_at)
      .filter((t) => inDays > 0 || minutes(t) > minute)
      .sort()[0];
    if (at) return { open: false, next: { inDays, weekday, at } };
  }
  return { open: false, next: null };
}

/** "17:00" -> "5 PM", "21:30" -> "9:30 PM" */
export function formatTime(time: string): string {
  const hour = Number(time.slice(0, 2));
  const minute = time.slice(3, 5);
  return `${hour % 12 || 12}${minute === "00" ? "" : `:${minute}`} ${hour < 12 ? "AM" : "PM"}`;
}

export function describeOpenStatus(status: OpenStatus): string {
  if (status.open) return `Open until ${formatTime(status.closesAt)}`;
  if (!status.next) return "Closed for now";
  const { inDays, weekday, at } = status.next;
  const day = inDays === 0 ? "" : inDays === 1 ? "tomorrow " : `${WEEKDAYS[weekday]} `;
  return `Opens ${day}at ${formatTime(at)}`;
}

/** The week from Monday, with neighboring days that share the same hours on one line. */
export function summarizeWeek(
  weekly: readonly HoursPeriod[],
): { days: string; hours: string | null }[] {
  const rows: { from: number; to: number; hours: string | null }[] = [];
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const hours =
      weekly
        .filter((p) => p.weekday === day)
        .sort((a, b) => a.opens_at.localeCompare(b.opens_at))
        .map((p) => `${formatTime(p.opens_at)} to ${formatTime(p.closes_at)}`)
        .join(", ") || null;
    const last = rows.at(-1);
    if (last && last.hours === hours) last.to = day;
    else rows.push({ from: day, to: day, hours });
  }
  const short = (d: number) => (WEEKDAYS[d] ?? "").slice(0, 3);
  return rows.map(({ from, to, hours }) => ({
    days:
      from === 1 && to === 0
        ? "Every day"
        : from === to
          ? short(from)
          : `${short(from)} to ${short(to)}`,
    hours,
  }));
}

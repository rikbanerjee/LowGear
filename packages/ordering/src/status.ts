import { z } from "zod";
import { formatTime } from "./open";

/** The rules for moving between these live in move_order() in the database, and only there. */
export const ORDER_STATUSES = [
  "pending",
  "accepted",
  "preparing",
  "ready",
  "completed",
  "rejected",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_REASONS = [
  "too_busy",
  "sold_out",
  "closing",
  "no_answer",
  "customer",
  "no_show",
] as const;
export type OrderReason = (typeof ORDER_REASONS)[number];

const when = z.string().min(1);
const lineSchema = z.object({
  name: z.string(),
  qty: z.int(),
  line_total_cents: z.int(),
  modifiers: z.array(z.object({ name: z.string() })),
  notes: z.string(),
});
const orderFields = {
  number: z.int(),
  status: z.enum(ORDER_STATUSES),
  reason: z.enum(ORDER_REASONS).nullable(),
  created_at: when,
  status_at: when,
  /** Null means as soon as possible. */
  pickup_time: when.nullable(),
  ready_estimate: when.nullable(),
  notes: z.string(),
  currency: z.string(),
  subtotal_cents: z.int(),
  tax_cents: z.int(),
  total_cents: z.int(),
};

/** What get_order_by_token() shows the customer. */
export const customerOrderSchema = z.object({
  ...orderFields,
  restaurant: z.object({
    slug: z.string(),
    name: z.string(),
    phone: z.string().nullable(),
    address: z.string().nullable(),
    timezone: z.string(),
  }),
  /** Unanswered for longer than it should be. */
  slow: z.boolean(),
  items: z.array(lineSchema),
});
export type CustomerOrder = z.infer<typeof customerOrderSchema>;

/** What the restaurant sees of an order. */
export const orderCardSchema = z.object({
  ...orderFields,
  id: z.uuid(),
  name: z.string(),
  phone: z.string().nullable(),
  items: z.array(lineSchema.extend({ item_id: z.uuid() })),
});
export type OrderCard = z.infer<typeof orderCardSchema>;

/** Why a restaurant can or can't take an order this minute. See private.ordering_state(). */
export const ORDERING_STATES = [
  "open",
  "unpublished",
  "paused",
  "closed",
  "ended",
  "offline",
  "waiting",
] as const;
export type OrderingState = (typeof ORDERING_STATES)[number];

export const orderingStatusSchema = z.object({
  state: z.enum(ORDERING_STATES),
  asap: z.boolean(),
  slots: z.array(when),
  pickup_minutes: z.int(),
  tax_percent: z.number(),
  paused_until: when.nullable(),
});
export type OrderingStatus = z.infer<typeof orderingStatusSchema>;

export const boardFeedSchema = z.object({
  now: when,
  state: z.enum(ORDERING_STATES),
  paused: z.boolean(),
  paused_until: when.nullable(),
  orders: z.array(orderCardSchema),
  /** Finished in the last hour, newest first. */
  recent: z.array(orderCardSchema),
});
export type BoardFeed = z.infer<typeof boardFeedSchema>;

export const orderHistorySchema = z.object({
  day: z.string(),
  today: z.string(),
  orders: z.array(orderCardSchema),
  picked_up: z.int(),
  not_made: z.int(),
  food_cents: z.int(),
  tax_cents: z.int(),
  total_cents: z.int(),
});

/** The same rounding as place_order(), so the total on screen is the total that gets saved. */
export function taxCents(subtotalCents: number, percent: number): number {
  return Math.round((subtotalCents * Math.round(percent * 1000)) / 100_000);
}

/** "6:55 PM" on the restaurant's clock, whatever clock the reader's phone is on. */
export function clockTime(at: string | Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(at));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return formatTime(`${part("hour")}:${part("minute")}`);
}

/** "+15085550142" -> "508-555-0142". Numbers from elsewhere stay as they are. */
export function formatPhone(phone: string): string {
  return phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "$1-$2-$3");
}

/** In words, why no order can be sent now. Null when one can. */
export function whyNotNow(
  ordering: Pick<OrderingStatus, "state" | "paused_until">,
  timeZone: string,
): string | null {
  switch (ordering.state) {
    case "open":
      return null;
    case "paused":
      return ordering.paused_until
        ? `Online orders are paused until ${clockTime(ordering.paused_until, timeZone)}`
        : "Online orders are paused";
    case "ended":
      return "Online orders have ended for today";
    case "closed":
      return "The kitchen is closed right now";
    case "waiting":
      return "The kitchen is catching up. Try again in a few minutes";
    default:
      return "Online orders are off right now";
  }
}

export const placeResultSchema = z.union([
  z.object({ token: z.string().regex(/^[0-9a-f]{64}$/), number: z.int(), same: z.boolean() }),
  z.object({
    problem: z.string(),
    about: z.string().nullish(),
    left: z.number().nullish(),
  }),
]);
export type PlaceResult = z.infer<typeof placeResultSchema>;

/** What the customer reads when place_order() turns an order down. Nothing was saved. */
export function placeProblem({
  problem,
  about,
  left,
}: Extract<PlaceResult, { problem: string }>): string {
  switch (problem) {
    case "name":
      return "Enter your name.";
    case "phone":
      return "Enter a phone number with the area code, like 508-555-0142.";
    case "time":
      return "That pickup time has passed. Pick another one.";
    case "menu_changed":
      return "The menu just changed. Check your order, then send it again.";
    case "sold_out":
      return `${about} just sold out. Take it off, then send your order again.`;
    case "not_enough":
      return `Only ${left} ${about} left. Change how many you want, then send your order again.`;
    case "choices":
      return `The choices for ${about} have changed. Take it off and add it again.`;
    case "too_big":
      return "That's a big order. Please call the restaurant to place it.";
    case "busy":
      return "The kitchen has a lot of orders waiting. Try again in a few minutes, or call.";
    case "empty":
      return "Add something to your order first.";
    default:
      return "The restaurant isn't taking online orders right now. Your order wasn't sent.";
  }
}

import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { useSaved, writeSaved } from "./saved";

const schema = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/),
  number: z.int(),
  at: z.number(),
});
const HALF_A_DAY = 12 * 60 * 60 * 1000;
const keyFor = (slug: string) => `lowgear-last-order-${slug}`;

export function rememberOrder(slug: string, order: { token: string; number: number }) {
  const { token, number } = order;
  writeSaved(keyFor(slug), JSON.stringify({ token, number, at: Date.now() }));
}

const never = () => () => {};
const openedAt = () => pageOpened;
const pageOpened = Date.now();

/** The order placed from this browser in the last twelve hours, if any. */
export function useLastOrder(slug: string) {
  const raw = useSaved(keyFor(slug));
  const now = useSyncExternalStore(never, openedAt, () => 0);
  return useMemo(() => {
    try {
      const last = schema.parse(JSON.parse(raw ?? ""));
      return now - last.at < HALF_A_DAY ? last : null;
    } catch {
      return null;
    }
  }, [raw, now]);
}

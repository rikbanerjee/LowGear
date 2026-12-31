import { placeResultSchema, type PlaceResult } from "@lowgear/ordering";
import { readSaved, writeSaved } from "./saved";

export interface OrderRequest {
  name: string;
  phone: string;
  notes: string;
  pickup_time: string | null;
  menu_version: number;
  total_cents: number;
  lines: { item_id: string; option_ids: string[]; quantity: number; notes: string }[];
}

const keyFor = (slug: string) => `lowgear-sending-${slug}`;

/**
 * One key per order, kept until the restaurant has it. However often it is sent, from this
 * tab or another one, before or after a reload, the server makes one order out of it.
 */
function sendingKey(slug: string): string {
  const saved = readSaved(keyFor(slug));
  if (saved) return saved;
  const key = [...crypto.getRandomValues(new Uint8Array(16))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  writeSaved(keyFor(slug), key);
  return key;
}

export const forgetSending = (slug: string) => writeSaved(keyFor(slug), null);

async function post(base: string, body: object): Promise<unknown> {
  const response = await fetch(`${base}/order/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
  // 400 means asking again won't help. Anything else might be a passing fault.
  if (!response.ok && response.status !== 400) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const WAITS = [0, 1000, 2500, 5000, 8000];

/** Null means no answer after several tries: the order may or may not have arrived. */
export async function sendOrder(
  base: string,
  slug: string,
  order: OrderRequest,
  onRetry: () => void,
): Promise<PlaceResult | null> {
  const key = sendingKey(slug);
  for (const [attempt, wait] of WAITS.entries()) {
    if (attempt > 0) onRetry();
    await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      return placeResultSchema.parse(await post(base, { order: { ...order, key } }));
    } catch (error) {
      console.warn("sending the order failed", error);
    }
  }
  return null;
}

/** An order that was sent earlier and arrived, though this page never heard back. */
export async function findSentOrder(base: string, slug: string): Promise<PlaceResult | null> {
  const key = readSaved(keyFor(slug));
  if (!key) return null;
  try {
    const found = (await post(base, { find: key })) as { found: unknown };
    return found.found ? placeResultSchema.parse({ same: true, ...(found.found as object) }) : null;
  } catch {
    return null;
  }
}

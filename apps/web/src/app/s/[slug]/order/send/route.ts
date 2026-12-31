import { createPublicClient } from "@lowgear/db";
import { z } from "zod";
import { supabaseConfig } from "@/lib/supabase/config";

const line = z.object({
  item_id: z.uuid(),
  option_ids: z.array(z.uuid()).max(60),
  quantity: z.int(),
  notes: z.string().max(200),
});
const key = z.string().regex(/^[0-9a-f]{32}$/);
const body = z.union([
  z.object({
    order: z.object({
      key,
      name: z.string().max(200),
      phone: z.string().max(40),
      notes: z.string().max(300),
      pickup_time: z.iso.datetime({ offset: true }).nullable(),
      menu_version: z.int(),
      total_cents: z.int(),
      lines: z.array(line).max(100),
    }),
  }),
  z.object({ find: key }),
]);

/**
 * Hands an order to place_order(), which checks everything. Any answer other than 200 or 400
 * tells the page to try again, which is always safe: see sendOrder().
 */
export async function POST(request: Request, { params }: RouteContext<"/s/[slug]/order/send">) {
  const { slug } = await params;
  const config = supabaseConfig();
  if (!config) return Response.json({ problem: "unpublished" });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ problem: "menu_changed" }, { status: 400 });

  const client = createPublicClient(config.url, config.key);
  const signal = AbortSignal.timeout(9000);
  if ("find" in parsed.data) {
    const { data, error } = await client
      .rpc("find_order", { slug, key: parsed.data.find })
      .abortSignal(signal);
    return error ? failed("find_order", error) : Response.json({ found: data });
  }
  const { data, error } = await client
    .rpc("place_order", { slug, request: parsed.data.order })
    .abortSignal(signal);
  return error ? failed("place_order", error) : Response.json(data);
}

function failed(what: string, error: { code: string; message: string }) {
  console.error(`${what} failed`, error.code, error.message);
  return Response.json({ error: "Try again" }, { status: 503 });
}

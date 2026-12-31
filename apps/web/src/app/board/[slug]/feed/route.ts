import { boardFeedSchema, ORDER_REASONS, ORDER_STATUSES } from "@lowgear/ordering";
import { z } from "zod";
import { supabaseConfig } from "@/lib/supabase/config";
import { createUserClient } from "@/lib/supabase/server";

const status = z.enum(ORDER_STATUSES);
const body = z.object({
  restaurant: z.uuid(),
  session: z.uuid(),
  /** The screen is on and can be heard. Without it, online orders stay off. */
  live: z.boolean(),
  act: z
    .discriminatedUnion("do", [
      z.object({
        do: z.literal("move"),
        order: z.uuid(),
        from: status,
        to: status,
        minutes: z.int().min(1).max(240).optional(),
        why: z.enum(ORDER_REASONS).optional(),
      }),
      z.object({
        do: z.literal("time"),
        order: z.uuid(),
        ready_at: z.iso.datetime({ offset: true }),
      }),
      z.object({
        do: z.literal("pause"),
        paused: z.boolean(),
        minutes: z.int().min(1).max(1440).optional(),
      }),
    ])
    .optional(),
});
export type BoardRequest = z.infer<typeof body>;
export type BoardAct = NonNullable<BoardRequest["act"]>;

/**
 * The order screen's one address: do something if asked, then answer with everything on the
 * board. Repeating a request is always safe, so the screen simply sends it again when in doubt.
 */
export async function POST(request: Request) {
  // Only the board page itself may use the signed-in session.
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) {
    return Response.json({ error: "Wrong origin" }, { status: 403 });
  }
  if (!supabaseConfig()) return Response.json({ error: "No database" }, { status: 503 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Not understood" }, { status: 400 });
  const { restaurant, session, live, act } = parsed.data;

  const client = await createUserClient();
  const { data: user, error: signedOut } = await client.auth.getClaims();
  if (!user) {
    // A passing fault in the sign-in service must not look like being signed out.
    const passing = signedOut?.name === "AuthRetryableFetchError";
    return Response.json({ error: "Signed out" }, { status: passing ? 503 : 401 });
  }

  const signal = AbortSignal.timeout(9000);
  let moved = true;
  if (act) {
    const { data, error } =
      act.do === "move"
        ? await client
            .rpc("move_order", {
              target_order: act.order,
              from_status: act.from,
              to_status: act.to,
              ...(act.minutes && { minutes: act.minutes }),
              ...(act.why && { why: act.why }),
            })
            .abortSignal(signal)
        : act.do === "time"
          ? await client
              .rpc("set_ready_time", { target_order: act.order, ready_at: act.ready_at })
              .abortSignal(signal)
          : await client
              .rpc("pause_ordering", {
                target: restaurant,
                paused: act.paused,
                ...(act.minutes && { minutes: act.minutes }),
              })
              .abortSignal(signal);
    if (error) return failed(act.do, error);
    if (act.do === "move") moved = z.object({ ok: z.boolean() }).parse(data).ok;
  }
  const { data, error } = await client
    .rpc("board_feed", { target: restaurant, session, live })
    .abortSignal(signal);
  if (error) return failed("board_feed", error);
  const feed = boardFeedSchema.parse(data);
  return Response.json({ moved, feed }, { headers: { "Cache-Control": "no-store" } });
}

function failed(what: string, error: { code: string; message: string }) {
  console.error(`${what} failed`, error.code, error.message);
  const status = error.code === "42501" ? 403 : error.code === "22023" ? 400 : 503;
  return Response.json({ error: "Try again" }, { status });
}

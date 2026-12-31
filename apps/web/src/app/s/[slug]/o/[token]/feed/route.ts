import { loadCustomerOrder, orderClient } from "@/lib/customer-order";

type Context = RouteContext<"/s/[slug]/o/[token]/feed">;
const NO_STORE = { headers: { "Cache-Control": "no-store" } };

export async function GET(_request: Request, { params }: Context) {
  const { slug, token } = await params;
  const order = await loadCustomerOrder(slug, token);
  return Response.json({ order }, order ? NO_STORE : { status: 404 });
}

/** The customer calls it off, which only works until the restaurant has said yes. */
export async function DELETE(_request: Request, { params }: Context) {
  const { slug, token } = await params;
  const client = orderClient(token);
  if (!client || !(await loadCustomerOrder(slug, token))) {
    return Response.json({ order: null }, { status: 404 });
  }
  const { error } = await client.rpc("cancel_order_by_token", { token });
  if (error) {
    console.error("cancel_order_by_token failed", error.code, error.message);
    return Response.json({ error: "Try again" }, { status: 503 });
  }
  return Response.json({ order: await loadCustomerOrder(slug, token) }, NO_STORE);
}

import "server-only";
import { createPublicClient } from "@lowgear/db";
import { customerOrderSchema, type CustomerOrder } from "@lowgear/ordering";
import { supabaseConfig } from "./supabase/config";

const TOKEN = /^[0-9a-f]{64}$/;

export function orderClient(token: string) {
  const config = supabaseConfig();
  return config && TOKEN.test(token) ? createPublicClient(config.url, config.key) : null;
}

/** Null when the link is wrong, or belongs to another restaurant. */
export async function loadCustomerOrder(
  slug: string,
  token: string,
): Promise<CustomerOrder | null> {
  const client = orderClient(token);
  if (!client) return null;
  const { data, error } = await client.rpc("get_order_by_token", { token });
  if (error) throw new Error(`Could not load order: ${error.message}`);
  const order = data === null ? null : customerOrderSchema.parse(data);
  return order?.restaurant.slug === slug ? order : null;
}

import { orderingStatusSchema, type OrderingStatus } from "@lowgear/ordering";
import type { PublicClient } from "./client";

export async function getOrderingStatus(
  client: PublicClient,
  restaurantId: string,
): Promise<OrderingStatus> {
  const { data, error } = await client.rpc("ordering_status", { target: restaurantId });
  if (error) throw new Error(`Could not load ordering status: ${error.message}`);
  return orderingStatusSchema.parse(data);
}

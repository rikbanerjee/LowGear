import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export type PublicClient = SupabaseClient<Database>;

/** Anonymous client for public pages. Row Level Security decides what it can read. */
export function createPublicClient(url: string, publishableKey: string): PublicClient {
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

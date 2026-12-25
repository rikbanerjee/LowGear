import "server-only";
import type { Database } from "@lowgear/db";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { COOKIE_OPTIONS, supabaseConfig } from "./config";

/** Acts as the signed-in user. Row Level Security applies to everything it does. */
export async function createUserClient() {
  const config = supabaseConfig();
  if (!config) throw new Error("Supabase is not configured");
  const store = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Pages can't set cookies. proxy.ts has already refreshed the session.
        }
      },
    },
  });
}

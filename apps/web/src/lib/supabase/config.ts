export interface SupabaseConfig {
  url: string;
  key: string;
}

/** Null means this copy runs on demo data, without accounts. */
export function supabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

/** All auth happens on the server, so page scripts never need to read the session. */
export const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: Boolean(process.env.VERCEL_ENV),
  path: "/",
} as const;

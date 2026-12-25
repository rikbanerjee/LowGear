import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { createUserClient } from "@/lib/supabase/server";

/** Where Google sends people back. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code || !supabaseConfig()) redirect("/login?problem=google");
  const { error } = await (await createUserClient()).auth.exchangeCodeForSession(code);
  redirect(error ? "/login?problem=google" : "/admin");
}

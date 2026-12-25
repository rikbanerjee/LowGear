"use server";

import { redirect } from "next/navigation";
import { supabaseConfig } from "@/lib/supabase/config";
import { createUserClient } from "@/lib/supabase/server";

export async function confirmSignIn(form: FormData): Promise<void> {
  if (!supabaseConfig()) redirect("/login");
  const client = await createUserClient();
  const { error } = await client.auth.verifyOtp({
    type: "email",
    token_hash: String(form.get("token_hash") ?? ""),
  });
  redirect(error ? "/login?problem=link" : "/admin");
}

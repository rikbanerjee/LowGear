"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseConfig } from "@/lib/supabase/config";
import { createUserClient } from "@/lib/supabase/server";

export interface LoginState {
  sentTo?: string;
  error?: string;
}

/** Next.js already rejects actions whose Origin doesn't match the host. Supabase's redirect allow list is the second check. */
async function origin(): Promise<string> {
  const value = (await headers()).get("origin");
  if (!value) throw new Error("Missing origin");
  return value;
}

export async function sendLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!supabaseConfig()) return { error: "Sign-in isn't set up on this copy of the site." };
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { error: "Enter a valid email address." };
  const client = await createUserClient();
  const { error } = await client.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: `${await origin()}/auth/confirm` },
  });
  if (error?.status === 429) return { error: "Too many tries. Wait a minute, then try again." };
  if (error) {
    console.error("signInWithOtp failed", error.code);
    return { error: "We couldn't send the email. Try again in a moment." };
  }
  return { sentTo: email.data };
}

/** Only our own pages, so a crafted link can't send someone elsewhere after signing in. */
const NEXT = /^\/(admin|board)(\/[a-z0-9-]+)*$/;

/**
 * The code from the same email. A kitchen tablet often has no email on it, and an app on an
 * iPad's home screen can't be opened from a link.
 */
export async function checkCode(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!supabaseConfig()) return { error: "Sign-in isn't set up on this copy of the site." };
  const email = String(form.get("email"));
  const token = String(form.get("code") ?? "").replace(/\D/g, "");
  if (token.length !== 6) return { sentTo: email, error: "Enter the 6 numbers from the email." };
  const client = await createUserClient();
  const { error } = await client.auth.verifyOtp({ type: "email", email, token });
  if (error?.status === 429) {
    return { sentTo: email, error: "Too many tries. Wait a few minutes, then try again." };
  }
  if (error) {
    return {
      sentTo: email,
      error: "That code is wrong or has expired. Check it, or get a new one.",
    };
  }
  const next = String(form.get("next") ?? "");
  redirect(NEXT.test(next) ? next : "/admin");
}

export async function signInWithGoogle(): Promise<void> {
  if (process.env.GOOGLE_SIGN_IN !== "1") redirect("/login");
  const client = await createUserClient();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await origin()}/auth/callback` },
  });
  redirect(error ? "/login?problem=google" : data.url);
}

export async function signOut(): Promise<void> {
  await (await createUserClient()).auth.signOut({ scope: "local" });
  redirect("/login");
}

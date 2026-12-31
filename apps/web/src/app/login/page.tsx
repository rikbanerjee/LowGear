import type { Metadata } from "next";
import { signInWithGoogle } from "./actions";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const PROBLEMS: Record<string, string> = {
  link: "That link has expired or was already used. Get a new one below.",
  google: "Google sign-in didn't finish. Try again, or use your email.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { problem, next } = await searchParams;
  const message = typeof problem === "string" ? PROBLEMS[problem] : undefined;
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Sign in to LowGear</h1>
      <p className="mt-2 mb-8 text-neutral-600">
        New here? Use the same form and we&apos;ll set up your account.
      </p>
      {message && <p className="mb-6 rounded-lg bg-amber-50 p-4 text-amber-950">{message}</p>}
      <LoginForm next={typeof next === "string" ? next : ""} />
      {process.env.GOOGLE_SIGN_IN === "1" && (
        <form action={signInWithGoogle} className="mt-6">
          <button className="min-h-11 rounded-lg border border-neutral-300 px-5 font-medium hover:bg-neutral-50">
            Continue with Google
          </button>
        </form>
      )}
    </main>
  );
}

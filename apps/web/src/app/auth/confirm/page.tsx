import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/form";
import { confirmSignIn } from "./actions";

// The address holds a one-time token, so don't pass it on to other sites.
export const metadata: Metadata = { title: "Sign in", referrer: "no-referrer" };

/** Email scanners open links by themselves. Needing a tap stops them from using up the token. */
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const { token_hash: token } = await searchParams;
  if (typeof token !== "string") redirect("/login?problem=link");
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">You&apos;re almost in</h1>
      <form action={confirmSignIn} className="mt-6">
        <input type="hidden" name="token_hash" value={token} />
        <SubmitButton>Finish signing in</SubmitButton>
      </form>
    </main>
  );
}

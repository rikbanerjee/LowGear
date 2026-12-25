import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { requireUser } from "@/lib/admin";
import { signOut } from "../login/actions";

export const metadata: Metadata = { title: "LowGear admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { email } = await requireUser();
  return (
    <>
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-6 py-3">
          <Link href="/admin" className="font-semibold">
            LowGear
          </Link>
          <span className="ml-auto min-w-0 truncate text-sm text-neutral-600">{email}</span>
          <form action={signOut}>
            <button className="min-h-11 text-sm whitespace-nowrap underline">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-10">{children}</main>
    </>
  );
}

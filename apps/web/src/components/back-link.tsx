import Link from "next/link";

export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="mb-3 inline-flex min-h-11 items-center text-neutral-600 underline">
      {children}
    </Link>
  );
}

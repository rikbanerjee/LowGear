import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderStatusView } from "@/components/storefront/order-status";
import { loadCustomerOrder } from "@/lib/customer-order";
import { siteBase } from "@/lib/site";

// The address is the key to the order, so it isn't passed on or listed anywhere.
export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false },
  referrer: "no-referrer",
};

export default async function OrderStatusPage({
  params,
  searchParams,
}: PageProps<"/s/[slug]/o/[token]">) {
  const { slug, token } = await params;
  const order = await loadCustomerOrder(slug, token);
  if (!order) notFound();
  const base = await siteBase(slug);
  return (
    <>
      {(await searchParams).first === "1" && (
        <p className="bg-extra2 px-5 py-4 text-center font-bold text-[#170f26]">
          This order had already arrived, so your last changes aren&apos;t in it. Need them? Cancel
          it below if you still can, or call.
        </p>
      )}
      <OrderStatusView initial={order} feed={`${base}/o/${token}/feed`} />
      <p className="mx-auto max-w-xl px-5 pb-12">
        <Link
          href={`${base}/menu`}
          className="flex min-h-13 items-center justify-center rounded-site border-2 border-current px-5 font-bold"
        >
          Back to the menu
        </Link>
      </p>
    </>
  );
}

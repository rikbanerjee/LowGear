import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderReview } from "@/components/storefront/order-review";
import { SiteHeader } from "@/components/storefront/site-header";
import { siteView } from "@/components/storefront/view";
import { loadSite, siteBase } from "@/lib/site";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default async function OrderPage({ params }: PageProps<"/s/[slug]/order">) {
  const { slug } = await params;
  const site = await loadSite(slug);
  if (!site) notFound();
  const base = await siteBase(slug);
  return (
    <>
      <SiteHeader view={siteView(site, base)} />
      <main className="mx-auto max-w-xl px-5 pt-7 pb-12">
        <h1 className="display text-4xl text-title-on-page">Your order</h1>
        <OrderReview
          base={base}
          restaurant={site.restaurant.name}
          phone={site.restaurant.phone}
          timeZone={site.restaurant.timezone}
          menuVersion={site.version}
          ordering={site.ordering}
        />
      </main>
    </>
  );
}

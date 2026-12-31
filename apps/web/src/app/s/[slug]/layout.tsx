import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFrame } from "@/components/storefront/frame";
import { loadSite, siteBase } from "@/lib/site";

export async function generateMetadata({ params }: LayoutProps<"/s/[slug]">): Promise<Metadata> {
  const site = await loadSite((await params).slug);
  if (!site) return {};
  const { name, description } = site.restaurant;
  return { title: { default: name, template: `%s | ${name}` }, description };
}

export default async function SiteLayout({ params, children }: LayoutProps<"/s/[slug]">) {
  const { slug } = await params;
  const site = await loadSite(slug);
  if (!site) notFound();
  return (
    <SiteFrame
      restaurant={site.restaurant}
      menu={site.menu}
      soldOut={site.soldOut}
      paused={site.ordering ? site.ordering.state === "paused" : site.restaurant.orderingPaused}
      base={await siteBase(slug)}
    >
      {children}
    </SiteFrame>
  );
}

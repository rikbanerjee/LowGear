import { notFound } from "next/navigation";
import { Home } from "@/components/storefront/home";
import { siteView } from "@/components/storefront/view";
import { loadSite, siteBase } from "@/lib/site";

export default async function HomePage({ params }: PageProps<"/s/[slug]">) {
  const { slug } = await params;
  const site = await loadSite(slug);
  if (!site) notFound();
  return <Home view={siteView(site.restaurant, site.menu, site.soldOut, await siteBase(slug))} />;
}

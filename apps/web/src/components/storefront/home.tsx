import type { SiteStyle } from "@lowgear/db";
import type { ComponentType } from "react";
import { BohemianHome } from "./bohemian-home";
import { BoldHome } from "./bold-home";
import { CoastalHome } from "./coastal-home";
import type { SiteView } from "./view";

const HOMES: Record<SiteStyle, ComponentType<{ view: SiteView }>> = {
  bohemian: BohemianHome,
  coastal: CoastalHome,
  bold: BoldHome,
};

export function Home({ view }: { view: SiteView }) {
  const Styled = HOMES[view.restaurant.site.style];
  return <Styled view={view} />;
}

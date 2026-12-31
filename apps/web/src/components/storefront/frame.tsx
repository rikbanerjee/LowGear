import type { Restaurant } from "@lowgear/db";
import type { Menu } from "@lowgear/ordering";
import { siteTheme } from "@lowgear/ui";
import type { ReactNode } from "react";
import { CartProvider, OrderBar } from "./cart";
import "./fonts.css";

/** Colors, fonts and the customer's order, around every page of a restaurant's site. */
export function SiteFrame({
  restaurant,
  menu,
  soldOut,
  paused,
  base,
  children,
}: {
  restaurant: Restaurant;
  menu: Menu;
  soldOut: ReadonlySet<string>;
  paused: boolean;
  base: string;
  children: ReactNode;
}) {
  return (
    <div className="site flex flex-col" style={siteTheme(restaurant.site)}>
      <CartProvider slug={restaurant.slug} menu={menu} soldOutIds={[...soldOut]} paused={paused}>
        <div className="flex-1">{children}</div>
        <OrderBar base={base} />
      </CartProvider>
    </div>
  );
}

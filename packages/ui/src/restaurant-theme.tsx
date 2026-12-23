import type { CSSProperties, ReactNode } from "react";
import { readableTextOn } from "./contrast";

export interface ThemeColors {
  primaryColor: string;
  accentColor: string;
}

/** Turns a restaurant's branding into CSS variables that Tailwind classes read. */
export function RestaurantTheme({
  colors,
  children,
}: {
  colors: ThemeColors;
  children: ReactNode;
}) {
  const style = {
    "--brand": colors.primaryColor,
    "--brand-foreground": readableTextOn(colors.primaryColor),
    "--brand-accent": colors.accentColor,
  } as CSSProperties;
  return <div style={style}>{children}</div>;
}

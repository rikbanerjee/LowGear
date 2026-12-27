import type { CSSProperties } from "react";
import { mix, readable, readableTextOn } from "./contrast";

interface StyleTokens {
  display: string;
  body: string;
  /** Heading weight and spacing that suit the display font. */
  weight: string;
  tracking: string;
  radius: string;
  page: string;
  ink: string;
  /** A second and third color that give the style its character. */
  extra: string;
  extra2: string;
}

const STYLES = {
  bohemian: {
    display: '"Yatra One", serif',
    body: "Hind, sans-serif",
    weight: "400",
    tracking: "0",
    radius: "14px",
    page: "#ffffff",
    ink: "#2e1229",
    extra: "#0f6b65",
    extra2: "#ffe9bf",
  },
  coastal: {
    display: "Shrikhand, serif",
    body: "Outfit, sans-serif",
    weight: "400",
    tracking: "0",
    radius: "18px",
    page: "#ddf1ef",
    ink: "#06303f",
    extra: "#0fa3a6",
    extra2: "#ffd23f",
  },
  bold: {
    display: "Unbounded, sans-serif",
    body: "Sora, sans-serif",
    weight: "900",
    tracking: "-0.04em",
    radius: "28px",
    page: "#170f26",
    ink: "#ffffff",
    extra: "#ffb400",
    extra2: "#c9b6ff",
  },
} satisfies Record<string, StyleTokens>;

export interface SiteLook {
  style: keyof typeof STYLES;
  /** Main background color. */
  primaryColor: string;
  /** Order button color. */
  accentColor: string;
}

/**
 * CSS variables for a restaurant's site. Every text color is worked out from its background,
 * so an owner can pick any two colors and the site stays readable.
 */
export function siteTheme({ style, primaryColor, accentColor }: SiteLook): CSSProperties {
  const s = STYLES[style];
  const deep = mix(primaryColor, "#000000", 0.45);
  return {
    "--font-display": s.display,
    "--font-body": s.body,
    "--display-weight": s.weight,
    "--display-tracking": s.tracking,
    "--radius": s.radius,
    "--page": s.page,
    "--ink": s.ink,
    "--muted": mix(s.ink, s.page, 0.28),
    "--line": mix(s.ink, s.page, 0.82),
    "--ground": primaryColor,
    "--on-ground": readableTextOn(primaryColor),
    "--title-on-ground": readable(accentColor, primaryColor),
    "--deep": deep,
    "--on-deep": readableTextOn(deep),
    "--title-on-deep": readable(accentColor, deep),
    "--button": accentColor,
    "--on-button": readableTextOn(accentColor),
    "--title-on-page": readable(primaryColor, s.page),
    "--accent-on-white": readable(accentColor, "#ffffff"),
    "--link": readable(primaryColor, "#ffffff"),
    "--extra": s.extra,
    "--on-extra": readableTextOn(s.extra),
    "--extra2": s.extra2,
  } as CSSProperties;
}

/** Color pairs that suit each style. Owners can still choose their own. */
export const PALETTES: Record<
  SiteLook["style"],
  readonly { name: string; primary: string; accent: string }[]
> = {
  bohemian: [
    { name: "Marigold", primary: "#4a1242", accent: "#ffb52b" },
    { name: "Peacock", primary: "#0b4650", accent: "#ffc857" },
    { name: "Henna", primary: "#7a1f1f", accent: "#f2a93b" },
  ],
  coastal: [
    { name: "Reef", primary: "#06303f", accent: "#ff6b57" },
    { name: "Lagoon", primary: "#0b5c55", accent: "#ffb703" },
    { name: "Sunset", primary: "#5b1f4b", accent: "#ff7a59" },
  ],
  bold: [
    { name: "Hot", primary: "#ff4326", accent: "#d4ff3a" },
    { name: "Electric", primary: "#5b3df5", accent: "#ffe14d" },
    { name: "Mint", primary: "#00c389", accent: "#ff8a5c" },
  ],
};

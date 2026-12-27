import { expect, it } from "vitest";
import { contrast } from "./contrast";
import { PALETTES, siteTheme, type SiteLook } from "./site-theme";

const STYLES = Object.keys(PALETTES) as SiteLook["style"][];
const PAIRS = [
  ["--ground", "--on-ground"],
  ["--ground", "--title-on-ground"],
  ["--deep", "--on-deep"],
  ["--deep", "--title-on-deep"],
  ["--button", "--on-button"],
  ["--page", "--ink"],
  ["--page", "--muted"],
  ["--page", "--title-on-page"],
  ["--extra", "--on-extra"],
  ["#ffffff", "--accent-on-white"],
  ["#ffffff", "--link"],
] as const;

it("stays readable in every style, whatever two colors the owner picks", () => {
  const colors = ["#000000", "#ffffff", "#808080", "#ff0000", "#ffff00", "#0000ff", "#f5d565"];
  const looks: SiteLook[] = STYLES.flatMap((style) => [
    ...PALETTES[style].map((p) => ({ style, primaryColor: p.primary, accentColor: p.accent })),
    ...colors.flatMap((primaryColor) =>
      colors.map((accentColor) => ({ style, primaryColor, accentColor })),
    ),
  ]);
  for (const look of looks) {
    const vars = siteTheme(look) as Record<string, string>;
    const value = (name: string) => (name.startsWith("#") ? name : (vars[name] ?? ""));
    for (const [background, text] of PAIRS) {
      const ratio = contrast(value(background), value(text));
      expect(ratio, `${look.style} ${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

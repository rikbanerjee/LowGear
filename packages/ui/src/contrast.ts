type Rgb = [number, number, number];

function parse(hex: string): Rgb {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Expected #rrggbb, got ${hex}`);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

function luminance(hex: string): number {
  const [r, g, b] = parse(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Moves a color toward another one. 0 keeps it, 1 replaces it. */
export function mix(from: string, to: string, amount: number): string {
  const target = parse(to);
  const mixed = parse(from).map((c, i) => Math.round(c + ((target[i] ?? c) - c) * amount));
  return `#${mixed.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** Picks black or white text, whichever is more readable on a #rrggbb background. */
export function readableTextOn(hex: string): "#000000" | "#ffffff" {
  return contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000";
}

/** Keeps a color if it reads well on the background, or shifts it just far enough that it does. */
export function readable(color: string, background: string, ratio = 4.5): string {
  const target = readableTextOn(background);
  for (let amount = 0; amount < 1; amount += 0.05) {
    const candidate = mix(color, target, amount);
    if (contrast(candidate, background) >= ratio) return candidate;
  }
  return target;
}

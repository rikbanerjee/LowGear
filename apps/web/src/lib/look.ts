import { siteStyleSchema } from "@lowgear/db";
import { z } from "zod";

const color = z.string().regex(/^#[0-9a-f]{6}$/i, "Pick two colors.");

export const lookSchema = z.object({
  style: siteStyleSchema,
  primary_color: color,
  accent_color: color,
});
export type Look = z.infer<typeof lookSchema>;

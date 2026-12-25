"use server";

import { findOverlap, hoursPeriodSchema, WEEKDAYS } from "@lowgear/ordering";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRestaurant, requireUser } from "@/lib/admin";
import { isValidSlug } from "@/lib/tenant";
import { TIMEZONES } from "@/lib/timezones";

export interface FormState {
  error?: string;
}

const NOT_ALLOWED = "Only an owner or manager can change this.";
const FAILED = "That didn't save. Try again in a moment.";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const timezone = z.enum(TIMEZONES.map((t) => t.id));

/** During first-time setup, saving moves to the next step. Later it returns to the overview. */
function finish(form: FormData, slug: string, next?: string): never {
  revalidatePath(`/admin/r/${slug}`, "layout");
  redirect(form.get("setup") && next ? `/admin/r/${slug}/${next}?setup=1` : `/admin/r/${slug}`);
}

export async function checkSlug(slug: string): Promise<"free" | "taken" | "invalid"> {
  const { client } = await requireUser();
  if (typeof slug !== "string" || !isValidSlug(slug)) return "invalid";
  const { data, error } = await client.rpc("slug_taken", { candidate: slug });
  if (error) throw new Error(`Could not check link: ${error.message}`);
  return data ? "taken" : "free";
}

export async function createRestaurant(_prev: FormState, form: FormData): Promise<FormState> {
  const { client } = await requireUser();
  const name = text(form, "name");
  const slug = text(form, "slug").toLowerCase();
  if (!name || name.length > 120) return { error: "Enter your restaurant's name." };
  if (!isValidSlug(slug)) {
    return { error: "Use letters, numbers and dashes in the link. Some words are reserved." };
  }
  const { error } = await client.rpc("create_restaurant", {
    name,
    slug,
    timezone: TIMEZONES[0].id,
  });
  if (error?.code === "23505") return { error: "That link is taken. Try another one." };
  if (error?.code === "P0001") return { error: error.message };
  if (error) {
    console.error("create_restaurant failed", error.code, error.message);
    return { error: FAILED };
  }
  redirect(`/admin/r/${slug}/details?setup=1`);
}

export async function saveDetails(
  slug: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const restaurant = await requireRestaurant(slug);
  if (!restaurant.canEdit) return { error: NOT_ALLOWED };
  const parsed = z
    .object({
      address: z.string().min(5, "Enter your address.").max(300, "That address is too long."),
      phone: z.string().regex(/^\+?[\d\s().-]{7,20}$/, "Enter a valid phone number."),
      timezone,
      cuisine: z.string().max(60, "Keep the food type under 60 characters."),
      description: z.string().max(300, "Keep the description under 300 characters."),
    })
    .safeParse({
      address: text(form, "address"),
      phone: text(form, "phone"),
      timezone: text(form, "timezone"),
      cuisine: text(form, "cuisine"),
      description: text(form, "description"),
    });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? FAILED };
  const { error } = await restaurant.client
    .from("restaurants")
    .update(parsed.data)
    .eq("id", restaurant.id);
  if (error) return { error: FAILED };
  finish(form, slug, "hours");
}

export async function saveHours(
  slug: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  const restaurant = await requireRestaurant(slug);
  if (!restaurant.canEdit) return { error: NOT_ALLOWED };
  let raw: unknown;
  try {
    raw = JSON.parse(text(form, "hours"));
  } catch {
    return { error: FAILED };
  }
  const hours = z.array(hoursPeriodSchema).max(21).safeParse(raw);
  if (!hours.success) {
    return { error: "Fill in an opening and closing time for each open day." };
  }
  if (hours.data.length === 0) return { error: "Open at least one day." };
  const clash = findOverlap(hours.data);
  if (clash !== null) return { error: `${WEEKDAYS[clash]}'s hours overlap with the next ones.` };
  const { error } = await restaurant.client.rpc("replace_opening_hours", {
    target: restaurant.id,
    hours: hours.data,
  });
  if (error) return { error: FAILED };
  finish(form, slug, "look");
}

export async function saveLook(slug: string, _prev: FormState, form: FormData): Promise<FormState> {
  const restaurant = await requireRestaurant(slug);
  if (!restaurant.canEdit) return { error: NOT_ALLOWED };
  const color = text(form, "primary_color");
  if (!/^#[0-9a-f]{6}$/i.test(color)) return { error: "Pick a color." };
  const { error } = await restaurant.client
    .from("branding")
    .upsert({ restaurant_id: restaurant.id, primary_color: color });
  if (error) return { error: FAILED };
  finish(form, slug);
}

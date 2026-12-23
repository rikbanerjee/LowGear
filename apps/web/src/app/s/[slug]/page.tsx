import { RestaurantTheme } from "@lowgear/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadRestaurant } from "@/lib/restaurants";

export async function generateMetadata({ params }: PageProps<"/s/[slug]">): Promise<Metadata> {
  const restaurant = await loadRestaurant((await params).slug);
  if (!restaurant) return {};
  return { title: restaurant.name, description: restaurant.description };
}

export default async function StorefrontPage({ params }: PageProps<"/s/[slug]">) {
  const restaurant = await loadRestaurant((await params).slug);
  if (!restaurant) notFound();

  return (
    <RestaurantTheme colors={restaurant}>
      <header className="bg-brand px-6 py-16 text-brand-foreground">
        <div className="mx-auto max-w-2xl">
          <p className="text-sm">{restaurant.cuisine}</p>
          <h1 className="mt-1 text-4xl font-semibold tracking-tight">{restaurant.name}</h1>
          <p className="mt-4 text-lg">{restaurant.description}</p>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-10">
        <address className="space-y-2 not-italic">
          {restaurant.address && <p>{restaurant.address}</p>}
          {restaurant.phone && (
            <p>
              <a className="underline" href={`tel:${restaurant.phone.replace(/[^+\d]/g, "")}`}>
                {restaurant.phone}
              </a>
            </p>
          )}
        </address>
        <p className="mt-8 text-neutral-600">Our online menu is coming soon.</p>
      </main>
    </RestaurantTheme>
  );
}

import { notFound, redirect } from "next/navigation";
import { remove } from "@/app/admin/menu-actions";
import { BackLink } from "@/components/back-link";
import { DeleteButton } from "@/components/delete-button";
import { StepHeading } from "@/components/step-heading";
import { requireRestaurant } from "@/lib/admin";
import { loadMenu } from "@/lib/menu-admin";
import { DishForm } from "./dish-form";

export default async function DishPage({
  params,
  searchParams,
}: PageProps<"/admin/r/[slug]/menu/dish/[id]">) {
  const { slug, id } = await params;
  const { section, added } = await searchParams;
  const r = await requireRestaurant(slug);
  if (!r.canEdit) notFound();
  const { sections, groups } = await loadMenu(slug);
  if (sections.length === 0) redirect(`/admin/r/${slug}/menu`);
  const dishes = sections.flatMap((s) => s.menu_items.map((d) => ({ ...d, section: s.id })));
  const isNew = id === "new";
  const dish = isNew ? null : dishes.find((d) => d.id === id);
  if (dish === undefined) notFound();
  const justAdded = dishes.find((d) => d.id === added);
  return (
    <>
      <BackLink href={`/admin/r/${slug}/menu`}>Menu</BackLink>
      <StepHeading title={isNew ? "Add a dish" : "Edit dish"} />
      {justAdded && (
        <p role="status" className="mb-6 rounded-lg bg-green-100 px-4 py-3 text-green-950">
          {justAdded.name} is saved. Add the next one.
        </p>
      )}
      <DishForm
        // A fresh form for each dish when adding several in a row.
        key={`${id}-${String(added)}`}
        slug={slug}
        sections={sections.map((s) => ({ id: s.id, name: s.name }))}
        choices={groups.map((g) => ({
          id: g.id,
          name: g.name,
          options: g.modifiers.map((m) => m.name).join(", "),
        }))}
        section={dish?.section ?? String(section)}
        dish={
          dish && {
            id: dish.id,
            name: dish.name,
            description: dish.description,
            price_cents: dish.price_cents,
            dietary_tags: dish.dietary_tags,
            allergens: dish.allergens,
            group_ids: dish.menu_item_modifier_groups
              .sort((a, b) => a.position - b.position)
              .map((l) => l.group_id),
          }
        }
      />
      {dish && (
        <DeleteButton
          label="Delete this dish"
          warning={`Delete ${dish.name}? Customers can't order it from this moment.`}
          action={remove.bind(null, slug, "dish", dish.id)}
        />
      )}
    </>
  );
}

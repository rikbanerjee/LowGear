import { notFound } from "next/navigation";
import { remove } from "@/app/admin/menu-actions";
import { BackLink } from "@/components/back-link";
import { DeleteButton } from "@/components/delete-button";
import { StepHeading } from "@/components/step-heading";
import { requireRestaurant } from "@/lib/admin";
import { loadMenu } from "@/lib/menu-admin";
import { ChoiceForm } from "./choice-form";

export default async function ChoicePage({
  params,
}: PageProps<"/admin/r/[slug]/menu/choices/[id]">) {
  const { slug, id } = await params;
  const r = await requireRestaurant(slug);
  if (!r.canEdit) notFound();
  const group = id === "new" ? null : (await loadMenu(slug)).groups.find((g) => g.id === id);
  if (group === undefined) notFound();
  const dishes = group?.menu_item_modifier_groups.length ?? 0;
  return (
    <>
      <BackLink href={`/admin/r/${slug}/menu/choices`}>Choices and extras</BackLink>
      <StepHeading title={group ? "Edit choice" : "Add a choice"} />
      {dishes > 1 && (
        <p className="-mt-4 mb-6">Changes here apply to all {dishes} dishes using it.</p>
      )}
      <ChoiceForm slug={slug} group={group} />
      {group && (
        <DeleteButton
          label="Delete this choice"
          warning={
            dishes === 0
              ? `Delete ${group.name}?`
              : `Delete ${group.name}? It comes off ${dishes} ${dishes === 1 ? "dish" : "dishes"} when you publish.`
          }
          action={remove.bind(null, slug, "choice", group.id)}
        />
      )}
    </>
  );
}

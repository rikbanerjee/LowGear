import { notFound } from "next/navigation";
import { remove } from "@/app/admin/menu-actions";
import { BackLink } from "@/components/back-link";
import { DeleteButton } from "@/components/delete-button";
import { StepHeading } from "@/components/step-heading";
import { requireRestaurant } from "@/lib/admin";
import { loadMenu } from "@/lib/menu-admin";
import { SectionForm } from "./section-form";

export default async function SectionPage({
  params,
}: PageProps<"/admin/r/[slug]/menu/section/[id]">) {
  const { slug, id } = await params;
  const r = await requireRestaurant(slug);
  const section = (await loadMenu(slug)).sections.find((s) => s.id === id);
  if (!section || !r.canEdit) notFound();
  return (
    <>
      <BackLink href={`/admin/r/${slug}/menu`}>Menu</BackLink>
      <StepHeading title="Edit section" />
      <SectionForm slug={slug} section={section} />
      <DeleteButton
        label="Delete this section"
        warning={`Delete ${section.name}?`}
        action={remove.bind(null, slug, "section", id)}
      />
    </>
  );
}

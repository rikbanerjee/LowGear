import { StepHeading } from "@/components/step-heading";
import { requireRestaurant } from "@/lib/admin";
import { LookForm } from "./look-form";

export default async function LookPage({
  params,
  searchParams,
}: PageProps<"/admin/r/[slug]/look">) {
  const r = await requireRestaurant((await params).slug);
  const setup = (await searchParams).setup === "1";
  return (
    <>
      <StepHeading step={setup ? 4 : undefined} title="Pick your color" />
      <LookForm slug={r.slug} setup={setup} name={r.name} saved={r.branding?.primary_color} />
    </>
  );
}

import { StepHeading } from "@/components/step-heading";
import { requireRestaurant } from "@/lib/admin";
import { DetailsForm } from "./details-form";

export default async function DetailsPage({
  params,
  searchParams,
}: PageProps<"/admin/r/[slug]/details">) {
  const { slug, address, phone, timezone, tax_percent, cuisine, description } =
    await requireRestaurant((await params).slug);
  const setup = (await searchParams).setup === "1";
  return (
    <>
      <StepHeading step={setup ? 2 : undefined} title="Where to find you" />
      <DetailsForm
        slug={slug}
        setup={setup}
        defaults={{ address, phone, timezone, tax_percent, cuisine, description }}
      />
    </>
  );
}

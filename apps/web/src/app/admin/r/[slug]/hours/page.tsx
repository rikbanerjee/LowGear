import { StepHeading } from "@/components/step-heading";
import { requireRestaurant } from "@/lib/admin";
import { HoursForm } from "./hours-form";

export default async function HoursPage({
  params,
  searchParams,
}: PageProps<"/admin/r/[slug]/hours">) {
  const r = await requireRestaurant((await params).slug);
  const setup = (await searchParams).setup === "1";
  return (
    <>
      <StepHeading step={setup ? 3 : undefined} title="Opening hours" />
      <HoursForm slug={r.slug} setup={setup} saved={r.opening_hours} />
    </>
  );
}

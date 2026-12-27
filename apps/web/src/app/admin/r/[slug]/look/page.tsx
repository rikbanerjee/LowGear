import { siteStyleSchema } from "@lowgear/db";
import { PALETTES } from "@lowgear/ui";
import { StepHeading } from "@/components/step-heading";
import { requireRestaurant } from "@/lib/admin";
import { LookForm } from "./look-form";

export default async function LookPage({
  params,
  searchParams,
}: PageProps<"/admin/r/[slug]/look">) {
  const r = await requireRestaurant((await params).slug);
  const setup = (await searchParams).setup === "1";
  const style = siteStyleSchema.catch("bohemian").parse(r.branding?.style);
  return (
    <>
      <StepHeading step={setup ? 4 : undefined} title="Pick your look" />
      <LookForm
        slug={r.slug}
        setup={setup}
        name={r.name}
        saved={{
          style,
          primary_color: r.branding?.primary_color ?? PALETTES[style][0]?.primary ?? "#4a1242",
          accent_color: r.branding?.accent_color ?? PALETTES[style][0]?.accent ?? "#ffb52b",
        }}
      />
    </>
  );
}

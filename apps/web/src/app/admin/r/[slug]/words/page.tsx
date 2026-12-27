import { StepHeading } from "@/components/step-heading";
import { requireRestaurant } from "@/lib/admin";
import { WordsForm } from "./words-form";
import { faqSchema } from "@lowgear/db";
import { z } from "zod";

export default async function WordsPage({ params }: PageProps<"/admin/r/[slug]/words">) {
  const r = await requireRestaurant((await params).slug);
  const b = r.branding;
  return (
    <>
      <StepHeading title="Home page words" />
      <WordsForm
        slug={r.slug}
        saved={{
          headline: b?.headline ?? "",
          story: b?.story ?? "",
          story_by: b?.story_by ?? "",
          announcement: b?.announcement ?? "",
          offers_catering: b?.offers_catering ?? false,
          pickup_minutes: r.pickup_minutes,
          faqs: z.array(faqSchema).catch([]).parse(b?.faqs),
        }}
      />
    </>
  );
}

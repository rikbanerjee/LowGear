"use client";

import type { Faq } from "@lowgear/db";
import { useActionState } from "react";
import { saveWords, type FormState } from "@/app/admin/actions";
import { Field, FormError, SubmitButton } from "@/components/form";
import { inputClass } from "@/components/form-styles";

interface Words {
  headline: string;
  story: string;
  story_by: string;
  announcement: string;
  offers_catering: boolean;
  pickup_minutes: number;
  faqs: Faq[];
}

export function WordsForm({ slug, saved }: { slug: string; saved: Words }) {
  const [state, action] = useActionState<FormState, FormData>(saveWords.bind(null, slug), {});
  return (
    // React clears a form after its action runs. Keep what was typed when something needs fixing.
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-6">
      <Field
        label="Headline"
        name="headline"
        defaultValue={saved.headline}
        maxLength={80}
        hint="One line that sounds like you. Leave it empty to lead with your name."
      />
      <div>
        <label htmlFor="story" className="mb-1.5 block font-medium">
          In your own words
        </label>
        <textarea
          id="story"
          name="story"
          rows={3}
          maxLength={280}
          defaultValue={saved.story}
          aria-describedby="story-hint"
          className={inputClass}
        />
        <p id="story-hint" className="mt-1.5 text-sm text-neutral-600">
          Say it the way you&apos;d say it to a regular at the counter.
        </p>
      </div>
      <Field
        label="Who's talking"
        name="story_by"
        defaultValue={saved.story_by}
        maxLength={80}
        hint="For example: Meera, in the kitchen since 2009"
      />
      <Field
        label="Shout-out"
        name="announcement"
        defaultValue={saved.announcement}
        maxLength={90}
        hint="A special or a deal, in one line. Leave it empty to hide it."
      />
      <Field
        label="Usual pickup time, in minutes"
        name="pickup_minutes"
        type="number"
        inputMode="numeric"
        min={5}
        max={180}
        required
        defaultValue={saved.pickup_minutes}
      />
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          name="offers_catering"
          defaultChecked={saved.offers_catering}
          className="size-5"
        />
        We cater. Show a &quot;call about catering&quot; button.
      </label>
      <fieldset className="space-y-6">
        <legend className="mb-3 text-lg font-semibold">Questions people always ask</legend>
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-3">
            <Field
              label={`Question ${i + 1}`}
              name={`question_${i}`}
              maxLength={120}
              defaultValue={saved.faqs[i]?.question}
            />
            <Field
              label={`Answer ${i + 1}`}
              name={`answer_${i}`}
              maxLength={300}
              defaultValue={saved.faqs[i]?.answer}
            />
          </div>
        ))}
      </fieldset>
      <FormError message={state.error} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}

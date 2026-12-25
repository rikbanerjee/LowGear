"use client";

import { useActionState, useEffect, useState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { suggestSlug } from "@/lib/slug";
import { checkSlug, createRestaurant, type FormState } from "../actions";

type Check = Awaited<ReturnType<typeof checkSlug>>;

const MESSAGE: Record<Check, string> = {
  free: "This link is available.",
  taken: "This link is taken. Try adding your town.",
  invalid: "Use letters, numbers and dashes. Some words are reserved.",
};

export function NewRestaurantForm({ rootDomain }: { rootDomain: string }) {
  const [state, action] = useActionState<FormState, FormData>(createRestaurant, {});
  const [name, setName] = useState("");
  const [ownSlug, setOwnSlug] = useState<string | null>(null);
  const [check, setCheck] = useState<{ slug: string; result: Check } | null>(null);
  const slug = ownSlug ?? suggestSlug(name);

  useEffect(() => {
    if (!slug) return;
    let current = true;
    const timer = setTimeout(async () => {
      // The server checks again on submit, so a failed check here can stay quiet.
      const result = await checkSlug(slug).catch(() => null);
      if (current && result) setCheck({ slug, result });
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [slug]);

  return (
    <form action={action} className="space-y-6">
      <Field
        label="Restaurant name"
        name="name"
        required
        maxLength={120}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div>
        <Field
          label="Your website link"
          name="slug"
          required
          maxLength={63}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={slug}
          onChange={(e) => setOwnSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
          hint={
            <>
              <span className="break-all">
                {slug || "your-restaurant"}.{rootDomain}
              </span>
              . You won&apos;t be able to change this yourself later.
            </>
          }
        />
        <p aria-live="polite" className="mt-1.5 min-h-6 text-sm font-medium">
          {slug && check?.slug === slug ? MESSAGE[check.result] : ""}
        </p>
      </div>
      <FormError message={state.error} />
      <SubmitButton>Continue</SubmitButton>
    </form>
  );
}

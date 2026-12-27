"use client";

import { useState, useTransition } from "react";
import type { FormState } from "@/app/admin/actions";
import { FormError } from "./form";

/** Asks once before deleting, in place. */
export function DeleteButton({
  label,
  warning,
  action,
}: {
  label: string;
  warning: string;
  action: () => Promise<FormState>;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="mt-10 border-t border-neutral-200 pt-6">
      {asking ? (
        <div role="group" aria-label={label}>
          <p className="mb-3">{warning}</p>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const result = await action();
                  setError(result?.error);
                })
              }
              className="min-h-11 rounded-lg bg-red-700 px-5 font-medium text-white disabled:opacity-60"
            >
              {pending ? "Deleting…" : "Yes, delete"}
            </button>
            <button
              type="button"
              onClick={() => setAsking(false)}
              className="min-h-11 rounded-lg border border-neutral-300 px-5 font-medium"
            >
              Keep it
            </button>
          </div>
          <div className="mt-3">
            <FormError message={error} />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="min-h-11 text-red-700 underline"
        >
          {label}
        </button>
      )}
    </div>
  );
}

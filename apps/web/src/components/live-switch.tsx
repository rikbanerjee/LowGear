"use client";

import { useOptimistic, useState, useTransition } from "react";

/** Changes the live site as soon as it's flipped, and flips back if that failed. */
export function LiveSwitch({
  label,
  on,
  onText,
  offText,
  save,
}: {
  /** What it controls, for screen readers. */
  label: string;
  on: boolean;
  onText: string;
  offText: string;
  save: (on: boolean) => Promise<boolean>;
}) {
  const [shown, show] = useOptimistic(on);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <span className="shrink-0">
      <button
        type="button"
        role="switch"
        aria-checked={shown}
        aria-label={label}
        disabled={pending}
        onClick={() =>
          start(async () => {
            show(!shown);
            setFailed(!(await save(!shown)));
          })
        }
        className="flex min-h-11 items-center gap-2.5"
      >
        <span className={`text-sm ${shown ? "text-neutral-600" : "font-semibold text-red-700"}`}>
          {shown ? onText : offText}
        </span>
        <span
          className={`flex h-7 w-12 items-center rounded-full p-0.5 transition-colors ${shown ? "bg-green-700" : "bg-neutral-400"}`}
        >
          <span
            className={`size-6 rounded-full bg-white transition-transform ${shown ? "translate-x-5" : ""}`}
          />
        </span>
      </button>
      {failed && (
        <span role="alert" className="block text-right text-sm text-red-700">
          Didn&apos;t save. Try again.
        </span>
      )}
    </span>
  );
}

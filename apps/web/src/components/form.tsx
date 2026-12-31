"use client";

import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, inputClass } from "./form-styles";

export function SubmitButton({
  pending: busy = "Saving…",
  children,
}: {
  pending?: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass}>
      {pending ? busy : children}
    </button>
  );
}

export function Field({
  label,
  hint,
  name,
  ...input
}: { label: string; hint?: ReactNode; name: string } & Omit<ComponentProps<"input">, "name">) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        className={inputClass}
        aria-describedby={hint ? `${name}-hint` : undefined}
        {...input}
      />
      {hint && (
        <p id={`${name}-hint`} className="mt-1.5 text-sm text-neutral-600">
          {hint}
        </p>
      )}
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  return (
    <p role="alert" className="text-red-700 empty:hidden">
      {message}
    </p>
  );
}

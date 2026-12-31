"use client";

import { useActionState } from "react";
import { saveDetails, type FormState } from "@/app/admin/actions";
import { Field, FormError, SubmitButton } from "@/components/form";
import { inputClass } from "@/components/form-styles";
import { TIMEZONES } from "@/lib/timezones";

interface Details {
  address: string | null;
  phone: string | null;
  timezone: string;
  tax_percent: number;
  cuisine: string;
  description: string;
}

export function DetailsForm({
  slug,
  setup,
  defaults: { address, phone, timezone, tax_percent, cuisine, description },
}: {
  slug: string;
  setup: boolean;
  defaults: Details;
}) {
  // Keep what was typed when the server sends back an error.
  const [state, action] = useActionState<FormState & { values?: FormData }, FormData>(
    async (prev, form) => ({ ...(await saveDetails(slug, prev, form)), values: form }),
    {},
  );
  const value = (name: string, saved: string | null) =>
    String(state.values?.get(name) ?? saved ?? "");

  return (
    <form action={action} className="space-y-6">
      {setup && <input type="hidden" name="setup" value="1" />}
      <Field
        label="Address"
        name="address"
        required
        autoComplete="street-address"
        defaultValue={value("address", address)}
        hint="Street, town, state and ZIP."
      />
      <Field
        label="Phone"
        name="phone"
        type="tel"
        required
        autoComplete="tel"
        defaultValue={value("phone", phone)}
        hint="Customers will see this number."
      />
      <div>
        <label htmlFor="timezone" className="mb-1.5 block font-medium">
          Time zone
        </label>
        <select
          id="timezone"
          name="timezone"
          key={value("timezone", timezone)}
          defaultValue={value("timezone", timezone)}
          className={inputClass}
        >
          {TIMEZONES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <Field
        label="Meals tax, in percent"
        name="tax_percent"
        inputMode="decimal"
        required
        defaultValue={value("tax_percent", String(tax_percent))}
        hint="Added to online orders. In Massachusetts it's 6.25, or 7 in towns with the local meals tax. Use the rate on your own register."
      />
      <Field
        label="Type of food (optional)"
        name="cuisine"
        maxLength={60}
        defaultValue={value("cuisine", cuisine)}
        placeholder="Indian, pizza, cafe"
      />
      <Field
        label="Short description (optional)"
        name="description"
        maxLength={300}
        defaultValue={value("description", description)}
        hint="One line that shows under your name."
      />
      <FormError message={state.error} />
      <SubmitButton>{setup ? "Continue" : "Save"}</SubmitButton>
    </form>
  );
}

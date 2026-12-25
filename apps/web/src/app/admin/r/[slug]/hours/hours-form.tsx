"use client";

import { WEEKDAYS, type HoursPeriod } from "@lowgear/ordering";
import { useActionState, useState } from "react";
import { saveHours, type FormState } from "@/app/admin/actions";
import { FormError, SubmitButton } from "@/components/form";
import { inputClass } from "@/components/form-styles";

type Period = Pick<HoursPeriod, "opens_at" | "closes_at">;

const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;
const ALL_DAY: Period = { opens_at: "11:00", closes_at: "21:00" };

function startingWeek(saved: HoursPeriod[]): Period[][] {
  return WEEKDAYS.map((_, weekday) =>
    saved.length === 0
      ? [ALL_DAY]
      : saved
          .filter((p) => p.weekday === weekday)
          .map((p) => ({ opens_at: p.opens_at.slice(0, 5), closes_at: p.closes_at.slice(0, 5) }))
          .sort((a, b) => a.opens_at.localeCompare(b.opens_at)),
  );
}

export function HoursForm({
  slug,
  setup,
  saved,
}: {
  slug: string;
  setup: boolean;
  saved: HoursPeriod[];
}) {
  const [state, action] = useActionState<FormState, FormData>(saveHours.bind(null, slug), {});
  const [week, setWeek] = useState(() => startingWeek(saved));

  const setDay = (day: number, periods: Period[]) =>
    setWeek((w) => w.map((old, i) => (i === day ? periods : old)));
  const setTime = (day: number, index: number, change: Partial<Period>) =>
    setDay(
      day,
      (week[day] ?? []).map((p, i) => (i === index ? { ...p, ...change } : p)),
    );

  return (
    // React resets a form after its action, which would re-tick days the owner had closed.
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-6">
      {setup && <input type="hidden" name="setup" value="1" />}
      <input
        type="hidden"
        name="hours"
        value={JSON.stringify(week.flatMap((ps, weekday) => ps.map((p) => ({ weekday, ...p }))))}
      />
      <div className="divide-y divide-neutral-200 border-y border-neutral-200">
        {MONDAY_FIRST.map((day) => {
          const periods = week[day] ?? [];
          const name = WEEKDAYS[day];
          return (
            <fieldset key={day} className="py-4 sm:flex sm:gap-6">
              <legend className="sr-only">{name}</legend>
              <label className="flex min-h-11 items-center gap-3 font-medium sm:w-36">
                <input
                  type="checkbox"
                  className="size-5"
                  checked={periods.length > 0}
                  onChange={(e) => setDay(day, e.target.checked ? [ALL_DAY] : [])}
                />
                {name}
              </label>
              <div className="flex-1 space-y-3">
                {periods.length === 0 && (
                  <p className="flex min-h-11 items-center text-neutral-600">Closed</p>
                )}
                {periods.map((p, i) => (
                  <div key={i}>
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        required
                        aria-label={`${name} opens${i ? " again" : ""}`}
                        className={inputClass}
                        value={p.opens_at}
                        onChange={(e) => setTime(day, i, { opens_at: e.target.value })}
                      />
                      <span>to</span>
                      <input
                        type="time"
                        required
                        aria-label={`${name} closes${i ? " again" : ""}`}
                        className={inputClass}
                        value={p.closes_at}
                        onChange={(e) => setTime(day, i, { closes_at: e.target.value })}
                      />
                    </div>
                    {p.closes_at < p.opens_at && p.closes_at && (
                      <p className="mt-1 text-sm text-neutral-600">Closes the next day.</p>
                    )}
                  </div>
                ))}
                {periods.length === 1 && (
                  <button
                    type="button"
                    className="py-2 text-sm underline"
                    onClick={() =>
                      setDay(day, [
                        { opens_at: periods[0]?.opens_at ?? "11:00", closes_at: "14:30" },
                        { opens_at: "17:00", closes_at: periods[0]?.closes_at ?? "21:00" },
                      ])
                    }
                  >
                    Close between lunch and dinner
                  </button>
                )}
                {periods.length > 1 && (
                  <button
                    type="button"
                    className="py-2 text-sm underline"
                    onClick={() =>
                      setDay(day, [
                        {
                          opens_at: periods[0]?.opens_at ?? "11:00",
                          closes_at: periods.at(-1)?.closes_at ?? "21:00",
                        },
                      ])
                    }
                  >
                    Stay open all day
                  </button>
                )}
                {day === 1 && periods.length > 0 && (
                  <button
                    type="button"
                    className="ml-4 py-2 text-sm underline"
                    onClick={() => setWeek((w) => w.map(() => periods))}
                  >
                    Use for every day
                  </button>
                )}
              </div>
            </fieldset>
          );
        })}
      </div>
      <FormError message={state.error} />
      <SubmitButton>{setup ? "Continue" : "Save"}</SubmitButton>
    </form>
  );
}

/** All money is integer cents. Formatting is the only place it becomes a decimal. */
export function formatCents(cents: number, currency = "USD", locale = "en-US"): string {
  if (!Number.isSafeInteger(cents)) throw new RangeError(`Expected integer cents, got ${cents}`);
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

/** All money is integer cents. Formatting is the only place it becomes a decimal. */
export function formatCents(cents: number, currency = "USD", locale = "en-US"): string {
  if (!Number.isSafeInteger(cents)) throw new RangeError(`Expected integer cents, got ${cents}`);
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

const MAX_CENTS = 1_000_000;

/**
 * Reads a price a person typed: "16.99", "$16", "1,200.50". Null when it isn't clearly a price.
 * Works on the digits, never on a decimal number, so 16.99 can't turn into 1698 cents.
 */
export function parsePrice(typed: string): number | null {
  const match = /^\$?\s*(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d{1,2}))?$/.exec(typed.trim());
  if (!match || (match[1] === undefined && match[2] === undefined)) return null;
  const cents =
    Number((match[1] ?? "0").replaceAll(",", "")) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents <= MAX_CENTS ? cents : null;
}

/** 1699 -> "16.99", for putting a saved price back in a text box. */
export const priceInput = (cents: number) => (cents / 100).toFixed(2);

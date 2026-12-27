import { formatCents, summarizeWeek, type MenuItem } from "@lowgear/ordering";
import Link from "next/link";
import type { ReactNode } from "react";
import { mapHref, telHref, type SiteView } from "./view";

/**
 * Type size that fits a restaurant's name on one screen: the longest word sets the limit.
 * `em` is how wide an average letter of the display font is.
 */
export function fitName(name: string, em: number, max: string, width = "100vw"): string {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length), 1);
  return `min(calc((${width} - 5rem) / ${(longest * em).toFixed(2)}), ${max})`;
}

export const price = (item: MenuItem) => formatCents(item.price_cents);

export function OrderLink({
  view,
  className,
  children,
}: {
  view: SiteView;
  className: string;
  children: ReactNode;
}) {
  return (
    <Link href={`${view.base}/menu`} className={className}>
      {children}
    </Link>
  );
}

export function MenuLink({ view, className }: { view: SiteView; className: string }) {
  return (
    <Link
      href={`${view.base}/menu`}
      className={`flex min-h-11 items-center rounded-full px-5 font-bold ${className}`}
    >
      Menu
    </Link>
  );
}

export function Hours({ view }: { view: SiteView }) {
  if (view.restaurant.hours.length === 0) return null;
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1">
      {summarizeWeek(view.restaurant.hours).map(({ days, hours }) => (
        <div key={days} className="contents">
          <dt className="font-bold">{days}</dt>
          <dd>
            {(hours ?? "Closed").split(", ").map((period) => (
              <span key={period} className="block">
                {period}
              </span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ContactLinks({
  view,
  primary,
  secondary,
}: {
  view: SiteView;
  primary: string;
  secondary: string;
}) {
  const { address, phone } = view.restaurant;
  const base = "flex min-h-13 flex-1 items-center justify-center px-5 font-bold";
  return (
    <div className="mt-5 flex max-w-md gap-3">
      {address && (
        <a href={mapHref(address)} className={`${base} ${primary}`}>
          Directions
        </a>
      )}
      {phone && (
        <a href={telHref(phone)} className={`${base} ${secondary}`}>
          Call us
        </a>
      )}
    </div>
  );
}

export function Faqs({ view, className = "" }: { view: SiteView; className?: string }) {
  const { faqs } = view.restaurant.site;
  if (faqs.length === 0) return null;
  return (
    <div className={className}>
      {faqs.map((f) => (
        <details key={f.question} className="group border-t border-current/20">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-bold [&::-webkit-details-marker]:hidden">
            {f.question}
            <svg
              viewBox="0 0 24 24"
              className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </summary>
          <p className="pb-5">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}

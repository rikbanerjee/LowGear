import Link from "next/link";
import type { SiteView } from "./view";

/** The slim header on the menu and order pages. */
export function SiteHeader({ view }: { view: SiteView }) {
  return (
    <header className="bg-ground text-on-ground">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-5 pt-3 pb-4">
        <Link
          href={view.base || "/"}
          className="display flex min-h-11 items-center text-[1.65rem] text-title-on-ground"
        >
          {view.restaurant.name}
        </Link>
        <p className="font-medium">{view.status}</p>
        <p className="w-full">
          {view.restaurant.orderingPaused
            ? "Online orders are paused right now. You can still look around."
            : `Pickup takes about ${view.restaurant.pickupMinutes} minutes.`}
        </p>
      </div>
    </header>
  );
}

import { AddButton, DishButton } from "./cart";
import { ContactLinks, Faqs, fitName, Hours, MenuLink, OrderLink, price } from "./parts";
import { Photo } from "./photo";
import { telHref, type SiteView } from "./view";

const garland = { backgroundImage: "url(/site-art/garland.svg)" };
const blockprint = {
  backgroundImage: "url(/site-art/blockprint.svg)",
  backgroundSize: "118px",
};
const wrap = "mx-auto max-w-5xl px-5";

export function BohemianHome({ view }: { view: SiteView }) {
  const { restaurant: r, featured, photos } = view;
  const { site } = r;
  const gallery = photos.length >= 6 ? photos.slice(-4) : [];
  return (
    <>
      <header className="bg-deep text-on-deep">
        <div className="mx-auto max-w-6xl md:grid md:grid-cols-2 md:items-center md:gap-10 md:px-5 md:py-10">
          <div className="relative h-[480px] overflow-hidden md:order-2 md:h-[620px] md:rounded-t-full">
            {site.coverUrl ? (
              <Photo
                src={site.coverUrl}
                alt=""
                priority
                sizes="(min-width: 768px) 600px, 100vw"
                className="size-full"
              />
            ) : (
              <div className="size-full bg-ground" style={blockprint}>
                {/* eslint-disable-next-line @next/next/no-img-element -- decorative SVG */}
                <img
                  src="/site-art/mandala.svg"
                  alt=""
                  className="absolute top-1/2 left-1/2 w-[430px] max-w-none -translate-1/2 animate-[spin_120s_linear_infinite] motion-reduce:animate-none"
                />
                <div
                  className="absolute inset-x-0 top-0 h-40 bg-size-[390px_165px]"
                  style={garland}
                />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-deep md:hidden" />
          </div>
          <div className="relative -mt-14 px-5 pb-7 md:mt-0 md:p-0">
            <h1
              className="display text-title-on-deep"
              style={{ fontSize: site.headline ? "1.9rem" : fitName(r.name, 0.68, "4.25rem") }}
            >
              {r.name}
            </h1>
            {site.headline && (
              <p className="display mt-2 text-[2.5rem] md:text-6xl">{site.headline}</p>
            )}
            {r.description && <p className="mt-3 text-lg">{r.description}</p>}
            <OrderLink
              view={view}
              className="mt-6 flex min-h-17 items-center justify-between gap-3 rounded-site bg-button px-5 text-on-button"
            >
              <span className="text-[1.35rem] font-bold whitespace-nowrap">{view.orderLabel}</span>
              <span className="text-right leading-tight font-medium text-balance">
                {view.orderDetail}
              </span>
            </OrderLink>
            <p className="mt-2 flex min-h-11 items-center justify-between gap-4">
              <span>{view.status}</span>
              {site.offersCatering && r.phone && (
                <a href="#catering" className="flex min-h-11 items-center underline">
                  Feeding a crowd?
                </a>
              )}
            </p>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-5xl pt-9 pb-10">
          <div className="flex items-center justify-between gap-4 px-5">
            <h2 className="display text-[2rem] text-title-on-page">Start with these</h2>
            <MenuLink view={view} className="-mr-5 text-link underline" />
          </div>
          <ul className="no-scrollbar mt-3 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-1 md:grid md:grid-cols-4">
            {featured.map((d) => (
              <li
                key={d.id}
                className={`flex w-42 shrink-0 snap-start flex-col md:w-auto ${d.photo_url ? "" : "rounded-site bg-extra2 p-4"}`}
              >
                <div className="relative">
                  {d.photo_url && (
                    <Photo
                      src={d.photo_url}
                      alt={d.name}
                      sizes="240px"
                      className="aspect-square rounded-2xl"
                    />
                  )}
                  {d.photo_url && (
                    <AddButton
                      item={d}
                      className="absolute right-2 bottom-2 grid size-12 place-items-center rounded-full bg-button text-2xl font-bold text-on-button"
                    >
                      +
                    </AddButton>
                  )}
                </div>
                <DishButton item={d} className={`flex-1 ${d.photo_url ? "mt-2.5" : ""}`}>
                  <span className="block leading-tight font-bold">{d.name}</span>
                  <span className="mt-1 block text-muted">{price(d)}</span>
                </DishButton>
                {!d.photo_url && (
                  <AddButton
                    item={d}
                    className="mt-3 min-h-11 rounded-full bg-button px-4 font-bold text-on-button"
                  >
                    Add
                  </AddButton>
                )}
              </li>
            ))}
          </ul>
        </section>

        {site.announcement && (
          <p className="display bg-button px-5 py-6 text-center text-2xl text-on-button">
            {site.announcement}
          </p>
        )}

        {site.story && (
          <section className="bg-ground text-on-ground">
            <div className="h-36 bg-size-[118px]" style={blockprint}>
              <div className="h-41 bg-size-[390px_165px]" style={garland} />
            </div>
            <div className={`${wrap} pt-8 pb-10 md:grid md:grid-cols-2 md:items-center md:gap-12`}>
              {site.ownerPhotoUrl && (
                <Photo
                  src={site.ownerPhotoUrl}
                  alt=""
                  sizes="(min-width: 768px) 480px, 100vw"
                  className="mb-7 h-72 rounded-t-full rounded-b-2xl md:mb-0 md:h-96"
                />
              )}
              <figure className={site.ownerPhotoUrl ? "" : "md:col-span-2 md:text-center"}>
                <blockquote className="handwritten text-[2.1rem] md:text-5xl">
                  {site.story}
                </blockquote>
                {site.storyBy && <figcaption className="mt-4">{site.storyBy}</figcaption>}
              </figure>
            </div>
          </section>
        )}

        {site.offersCatering && r.phone && (
          <section id="catering" className="bg-extra text-on-extra">
            <div className={`${wrap} py-9`}>
              <h2 className="display text-[2rem] text-extra2">Forty cousins coming?</h2>
              <p className="mt-2 max-w-lg">
                Call us with the date, the headcount and how many vegetarians. We&apos;ll plan the
                trays.
              </p>
              <a
                href={telHref(r.phone)}
                className="mt-5 inline-flex min-h-13 items-center rounded-site border-2 border-extra2 px-6 font-bold"
              >
                Call about catering
              </a>
            </div>
          </section>
        )}

        {gallery.length > 0 && (
          <section className={`${wrap} pt-9`}>
            <h2 className="display text-[2rem] text-title-on-page">From the kitchen</h2>
            <ul className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
              {gallery.map((p) => (
                <li key={p.name}>
                  <Photo
                    src={p.src}
                    alt={p.name}
                    sizes="(min-width: 768px) 240px, 50vw"
                    className="aspect-square rounded-2xl"
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className={`${wrap} py-9 md:grid md:grid-cols-2 md:gap-12`}>
          {site.faqs.length > 0 && (
            <section className="mb-9 md:mb-0">
              <h2 className="display text-[2rem] text-title-on-page">Good to know</h2>
              <Faqs view={view} className="mt-3" />
            </section>
          )}
          <section>
            <h2 className="display text-[2rem] text-title-on-page">Find us</h2>
            {r.address && <address className="mt-2 not-italic">{r.address}</address>}
            <Hours view={view} />
            <ContactLinks
              view={view}
              primary="rounded-site bg-ground text-on-ground"
              secondary="rounded-site border-2 border-current text-link"
            />
          </section>
        </div>
      </main>
    </>
  );
}

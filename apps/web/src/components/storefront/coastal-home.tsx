import { AddButton, DishButton } from "./cart";
import { ContactLinks, Faqs, fitName, Hours, MenuLink, OrderLink, price } from "./parts";
import { Photo } from "./photo";
import { telHref, type SiteView } from "./view";

const wrap = "mx-auto max-w-5xl px-5";
const heading = "display text-[2.3rem] text-title-on-page";

function Wave({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 390 40"
      preserveAspectRatio="none"
      className={`block h-10 w-full ${className}`}
      aria-hidden
    >
      <path d="M0 22C50 2 95 2 145 20S250 40 300 20 365 6 390 14V40H0Z" fill="currentColor" />
    </svg>
  );
}

export function CoastalHome({ view }: { view: SiteView }) {
  const { restaurant: r, featured } = view;
  const { site } = r;
  const [lead, ...rest] = featured;
  return (
    <>
      <header className="relative">
        <Photo
          src={site.coverUrl ?? "/site-art/coast.svg"}
          alt=""
          priority
          sizes="100vw"
          position={site.coverUrl ? "50% 45%" : "50% 55%"}
          className="h-[470px] md:h-[560px]"
        />
        <div className="absolute inset-x-0 top-0 mx-auto flex max-w-5xl justify-between px-4 pt-3.5">
          <span className="flex min-h-11 items-center rounded-full bg-white px-5 font-bold text-neutral-900">
            {view.status}
          </span>
          <MenuLink view={view} className="bg-ground text-on-ground" />
        </div>
      </header>

      <main>
        <section className="relative mx-3.5 -mt-24 rounded-[30px] bg-white px-5 pt-6 pb-5 md:mx-auto md:-mt-52 md:max-w-xl md:px-8 md:py-8">
          <h1
            className="display text-accent-on-white"
            style={{ fontSize: fitName(r.name, 0.73, "4rem", "min(100vw, 36rem)") }}
          >
            {r.name}
          </h1>
          {site.headline && (
            <p className="mt-3 text-2xl leading-tight font-bold">{site.headline}</p>
          )}
          {r.description && <p className="mt-2.5 text-lg leading-snug">{r.description}</p>}
          <OrderLink
            view={view}
            className="mt-5 flex min-h-16 items-center justify-between gap-3 rounded-site bg-button px-5 text-on-button"
          >
            <span className="text-[1.35rem] font-bold whitespace-nowrap">{view.orderLabel}</span>
            <span className="text-right leading-tight font-medium text-balance">
              {view.orderDetail}
            </span>
          </OrderLink>
        </section>

        {site.announcement && (
          <p className={`${wrap} pt-8 text-center text-xl font-bold`}>{site.announcement}</p>
        )}

        <section className="mx-auto max-w-5xl px-3.5 pt-10 pb-11">
          <h2 className={`${heading} px-1.5`}>The one to try</h2>
          {lead && (
            <div className="mt-4 overflow-hidden rounded-[30px] bg-ground text-on-ground md:grid md:grid-cols-2">
              {lead.photo_url && (
                <Photo
                  src={lead.photo_url}
                  alt={lead.name}
                  sizes="(min-width: 768px) 512px, 100vw"
                  className="h-64 md:h-80"
                />
              )}
              <div className="flex items-center gap-3 px-5 py-5 md:flex-col md:items-start md:justify-center md:px-9">
                <DishButton item={lead} className="flex-1 md:flex-none">
                  <span className="block text-2xl leading-tight font-bold">{lead.name}</span>
                  <span className="mt-1 block">{lead.description}</span>
                  <span className="mt-1 block font-bold">{price(lead)}</span>
                </DishButton>
                <AddButton
                  item={lead}
                  className="min-h-13 min-w-13 rounded-full bg-button px-6 font-bold text-on-button"
                >
                  Add
                </AddButton>
              </div>
            </div>
          )}
          {rest.length > 0 && (
            <ul className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-3">
              {rest.map((d, i) => (
                <li
                  key={d.id}
                  className={`flex flex-col overflow-hidden rounded-3xl bg-white ${i === 2 ? "max-md:hidden" : ""}`}
                >
                  {d.photo_url && (
                    <Photo
                      src={d.photo_url}
                      alt={d.name}
                      sizes="(min-width: 768px) 330px, 50vw"
                      className="h-38 md:h-52"
                    />
                  )}
                  <DishButton item={d} className="flex-1 px-3.5 pt-3">
                    <span className="block leading-tight font-bold">{d.name}</span>
                    {!d.photo_url && (
                      <span className="mt-1 block text-base text-muted">{d.description}</span>
                    )}
                  </DishButton>
                  <div className="flex items-center justify-between py-2 pr-2.5 pl-3.5">
                    <span>{price(d)}</span>
                    <AddButton
                      item={d}
                      className="grid size-11 place-items-center rounded-full bg-extra2 text-2xl font-bold text-[#06303f]"
                    >
                      +
                    </AddButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <OrderLink
            view={view}
            className="mt-4 flex min-h-13 items-center justify-center rounded-site border-2 border-current px-5 font-bold text-title-on-page"
          >
            See the whole menu
          </OrderLink>
        </section>

        {site.story && (
          <section>
            <Wave className="-mb-px text-extra" />
            <div className="bg-extra px-5 pt-4 pb-14">
              <figure className="mx-auto max-w-lg -rotate-2 bg-white p-3.5 pb-6 text-[#24303a] shadow-2xl">
                {site.ownerPhotoUrl && (
                  <Photo
                    src={site.ownerPhotoUrl}
                    alt=""
                    sizes="(min-width: 512px) 512px, 100vw"
                    className="mb-4 h-60"
                  />
                )}
                <blockquote className="handwritten px-1.5 text-[1.85rem]">{site.story}</blockquote>
                {site.storyBy && (
                  <figcaption className="handwritten mt-3 px-1.5 text-[2.1rem] text-accent-on-white">
                    {site.storyBy}
                  </figcaption>
                )}
              </figure>
            </div>
          </section>
        )}

        {(site.faqs.length > 0 || (site.offersCatering && r.phone)) && (
          <section className={`${wrap} py-10`}>
            <h2 className={heading}>Good to know</h2>
            <Faqs view={view} className="mt-3" />
            {site.offersCatering && r.phone && (
              <p className="border-t border-current/20 py-4">
                Feeding a crowd?{" "}
                <a href={telHref(r.phone)} className="font-bold underline">
                  Call us about catering
                </a>
              </p>
            )}
          </section>
        )}

        <Wave
          className={`-mb-px text-ground ${site.story && !site.faqs.length ? "bg-extra" : ""}`}
        />
        <section className="bg-ground text-on-ground">
          <div className={`${wrap} pt-5 pb-10`}>
            <h2 className="display text-[2.3rem] text-title-on-ground">Come by</h2>
            {r.address && <address className="mt-2 not-italic">{r.address}</address>}
            <Hours view={view} />
            <ContactLinks
              view={view}
              primary="rounded-site bg-button text-on-button"
              secondary="rounded-site border-2 border-current"
            />
          </div>
        </section>
      </main>
    </>
  );
}

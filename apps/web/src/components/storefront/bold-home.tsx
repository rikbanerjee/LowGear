import type { MenuItem } from "@lowgear/ordering";
import { AddButton, DishButton } from "./cart";
import { ContactLinks, Faqs, fitName, Hours, MenuLink, OrderLink, price } from "./parts";
import { Photo } from "./photo";
import { telHref, type SiteView } from "./view";

const wrap = "mx-auto max-w-5xl px-4";
const heading = "display text-[2.1rem] md:text-5xl";

function BigDish({ dish, color }: { dish: MenuItem; color: string }) {
  return (
    <li className={`flex flex-col overflow-hidden rounded-[28px] text-[#170f26] ${color}`}>
      {dish.photo_url && (
        <Photo
          src={dish.photo_url}
          alt={dish.name}
          sizes="(min-width: 768px) 500px, 100vw"
          className="h-70 md:h-90"
        />
      )}
      <div className="flex flex-1 items-end gap-3.5 p-4.5">
        <DishButton item={dish} className="flex-1 self-start">
          <span className="display block text-[1.35rem] !leading-tight !font-bold">
            {dish.name}
          </span>
          <span className="mt-1.5 block leading-snug font-semibold">{dish.description}</span>
        </DishButton>
        <AddButton
          item={dish}
          className="min-h-13 rounded-full bg-[#170f26] px-5 font-bold whitespace-nowrap text-white"
        >
          + {price(dish)}
        </AddButton>
      </div>
    </li>
  );
}

export function BoldHome({ view }: { view: SiteView }) {
  const { restaurant: r, featured } = view;
  const { site } = r;
  const colors = ["bg-extra", "bg-extra2", "bg-white", "bg-extra"];
  return (
    <>
      <header className="bg-ground text-on-ground">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-center justify-between px-4 pt-3.5">
            <span className="font-bold">{view.status}</span>
            <MenuLink view={view} className="bg-[#170f26] text-white" />
          </div>
          <div className="px-4 pt-4 pb-5 md:pb-8">
            <h1
              className="display !leading-[0.94]"
              style={{ fontSize: fitName(r.name, 0.84, "9rem") }}
            >
              {r.name}
            </h1>
            {(site.headline || r.description) && (
              <p className="mt-4 max-w-xl text-lg leading-snug font-semibold">
                {site.headline || r.description}
              </p>
            )}
          </div>
        </div>
        <div className={site.coverUrl ? "relative" : "px-3.5 pb-5"}>
          {site.coverUrl && (
            <Photo
              src={site.coverUrl}
              alt=""
              priority
              sizes="100vw"
              position="50% 62%"
              className="h-[430px] md:h-[600px]"
            />
          )}
          <div
            className={site.coverUrl ? "absolute inset-x-3.5 bottom-3.5 md:bottom-10" : undefined}
          >
            <OrderLink
              view={view}
              className="mx-auto flex min-h-17 max-w-xl items-center justify-between gap-3 rounded-full bg-button px-7 text-on-button"
            >
              <span className="text-xl font-bold whitespace-nowrap">{view.orderLabel}</span>
              <span className="text-right text-base leading-tight font-semibold text-balance">
                {view.orderDetail}
              </span>
            </OrderLink>
          </div>
        </div>
      </header>

      <main>
        <section className={`${wrap} pt-9 pb-10`}>
          <h2 className={`${heading} px-1`}>Start here</h2>
          <ul className="mt-5 grid gap-3 md:grid-cols-2">
            {featured.map((d, i) => (
              <BigDish key={d.id} dish={d} color={colors[i] ?? "bg-extra"} />
            ))}
          </ul>
          {site.announcement && (
            <p className="display mt-3 rounded-[28px] bg-button px-5 py-6 text-[1.4rem] !leading-tight !font-bold text-on-button">
              {site.announcement}
            </p>
          )}
          <OrderLink
            view={view}
            className="mt-3 flex min-h-14 items-center justify-center rounded-full border-2 border-current px-5 font-bold"
          >
            See the whole menu
          </OrderLink>
        </section>

        {site.story && (
          <section className="bg-white text-[#170f26]">
            <figure className={`${wrap} py-10`}>
              <blockquote className="display max-w-3xl text-[1.6rem] !leading-[1.16] !font-bold md:text-4xl">
                “{site.story}”
              </blockquote>
              {(site.storyBy || site.ownerPhotoUrl) && (
                <figcaption className="mt-5 flex items-center gap-4 font-semibold">
                  {site.ownerPhotoUrl && (
                    <Photo
                      src={site.ownerPhotoUrl}
                      alt=""
                      sizes="80px"
                      className="size-20 shrink-0 rounded-full"
                    />
                  )}
                  {site.storyBy}
                </figcaption>
              )}
            </figure>
          </section>
        )}

        <div className={`${wrap} py-10 md:grid md:grid-cols-2 md:gap-12`}>
          <section>
            <h2 className={heading}>Where</h2>
            {r.address && <address className="mt-3 not-italic">{r.address}</address>}
            <Hours view={view} />
            <ContactLinks
              view={view}
              primary="rounded-full bg-white text-[#170f26]"
              secondary="rounded-full border-2 border-white"
            />
          </section>
          {(site.faqs.length > 0 || (site.offersCatering && r.phone)) && (
            <section className="mt-10 md:mt-0">
              <h2 className={heading}>Quick answers</h2>
              <Faqs view={view} className="mt-4" />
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
        </div>
      </main>
    </>
  );
}

"use client";

import {
  clockTime,
  formatCents,
  whyNotNow,
  type BoardFeed,
  type OrderCard,
} from "@lowgear/ordering";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { telHref } from "@/components/storefront/view";
import { CantMakeIt, PauseDialog } from "./dialogs";
import { SoldOutDialog } from "./sold-out";
import { Ticket } from "./ticket";
import { useBoard, type Board } from "./use-board";

const minutesSince = (at: string, now: number) =>
  Math.max(0, Math.floor((now - Date.parse(at)) / 60_000));
const ago = (at: string, now: number) => {
  const m = minutesSince(at, now);
  return m === 0 ? "just now" : `${m} min ago`;
};

export function BoardScreen({
  slug,
  id,
  name,
  timeZone,
  pickupMinutes,
  first,
}: {
  slug: string;
  id: string;
  name: string;
  timeZone: string;
  pickupMinutes: number;
  first: BoardFeed;
}) {
  const board = useBoard(slug, id, first);
  const { feed, live, trouble } = board;
  const [open, setOpen] = useState<"pause" | "sold-out" | null>(null);
  const [refusing, setRefusing] = useState<OrderCard | null>(null);
  const [printing, setPrinting] = useState<OrderCard | null>(null);

  const fresh = feed.orders.filter((o) => o.status === "pending");
  const cooking = feed.orders
    .filter((o) => o.status === "accepted" || o.status === "preparing")
    .sort((a, b) => (a.ready_estimate ?? "").localeCompare(b.ready_estimate ?? ""));
  const ready = feed.orders.filter((o) => o.status === "ready");

  useEffect(() => {
    if (!fresh.length) {
      document.title = `Orders | ${name}`;
      return;
    }
    const words = `${fresh.length} new order${fresh.length > 1 ? "s" : ""}`;
    let on = false;
    const flash = () => (document.title = (on = !on) ? `(!) ${words}` : name);
    flash();
    const timer = setInterval(flash, 1000);
    return () => clearInterval(timer);
  }, [fresh.length, name]);

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    addEventListener("afterprint", done);
    print();
    return () => removeEventListener("afterprint", done);
  }, [printing]);

  const card = { board, timeZone, onPrint: setPrinting, onRefuse: setRefusing };
  const offers = [
    Math.max(10, Math.round((pickupMinutes * 0.6) / 5) * 5),
    pickupMinutes,
    Math.round((pickupMinutes * 1.6) / 5) * 5,
  ];

  return (
    <>
      <div className="board flex min-h-dvh flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] lg:h-dvh">
        <header className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <h1 className="text-2xl font-extrabold text-[#FFC857]">{name}</h1>
          <Status board={board} timeZone={timeZone} />
          <div className="ml-auto flex flex-wrap gap-2">
            <HeaderButton onClick={() => setOpen("sold-out")}>Sold out</HeaderButton>
            {feed.paused ? (
              <HeaderButton
                onClick={() =>
                  board.act("pause", { do: "pause", paused: false }, "Online orders are back on.")
                }
              >
                Turn orders on
              </HeaderButton>
            ) : (
              <HeaderButton onClick={() => setOpen("pause")}>Pause orders</HeaderButton>
            )}
          </div>
        </header>
        <Alerts board={board} slug={slug} />
        <main className="grid flex-1 content-start gap-x-4 gap-y-8 px-4 pb-6 lg:min-h-0 lg:grid-cols-[1.15fr_1fr_1fr] lg:content-stretch">
          <Column title="New" count={fresh.length} color="#D4FF3A" empty="Nothing waiting.">
            {fresh.map((o) => (
              <NewCard key={o.id} order={o} offers={offers} {...card} />
            ))}
          </Column>
          <Column title="Cooking" count={cooking.length} color="#FFC857" empty="Nothing on.">
            {cooking.map((o) => (
              <CookingCard key={o.id} order={o} {...card} />
            ))}
          </Column>
          <Column
            title="At the counter"
            count={ready.length}
            color="#8FE3D8"
            empty="Nobody waiting."
          >
            {ready.map((o) => (
              <ReadyCard key={o.id} order={o} {...card} />
            ))}
            {feed.recent.length > 0 && <Recent board={board} timeZone={timeZone} />}
          </Column>
        </main>
        {!live && trouble !== "signed_out" && <Start board={board} name={name} />}
        {open === "pause" && (
          <PauseDialog
            onClose={() => setOpen(null)}
            onPause={(minutes) => board.act("pause", { do: "pause", paused: true, minutes })}
          />
        )}
        {open === "sold-out" && <SoldOutDialog slug={slug} onClose={() => setOpen(null)} />}
        {refusing && (
          <CantMakeIt
            key={refusing.id}
            slug={slug}
            order={refusing}
            onClose={() => setRefusing(null)}
            onSend={(why) =>
              board.move(refusing, refusing.status === "pending" ? "rejected" : "cancelled", {
                why,
              })
            }
          />
        )}
      </div>
      {printing && <Ticket order={printing} name={name} timeZone={timeZone} />}
    </>
  );
}

/** Covers everything until the sound works, so nobody can think they are taking orders. */
function Start({ board, name }: { board: Board; name: string }) {
  const [silent, setSilent] = useState(false);
  const waiting = board.feed.orders.filter((o) => o.status === "pending").length;
  return (
    <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-[#1F1026]/95 p-6">
      <div role="alertdialog" aria-labelledby="start-title" className="max-w-lg text-center">
        <h2 id="start-title" className="text-5xl leading-none font-extrabold text-[#D4FF3A]">
          {waiting ? `${waiting} waiting for an answer` : `Ready, ${name}?`}
        </h2>
        <p className="mt-5 text-xl">
          Turn the volume all the way up. You&apos;ll hear the order bell once, and online orders
          start coming in here.
        </p>
        <button
          type="button"
          autoFocus
          onClick={async () => setSilent(!(await board.start()))}
          className="mt-8 min-h-18 w-full rounded-2xl bg-[#D4FF3A] px-8 text-2xl font-extrabold text-[#1F1026]"
        >
          Start taking orders
        </button>
        <p role="alert" className="mt-4 text-lg font-semibold text-[#FFC857] empty:hidden">
          {silent &&
            "This device won't play sound. Check its volume and sound settings, then tap again."}
        </p>
        <p className="mt-6">
          Keep this screen open. If it closes or loses the internet, online orders stop within a
          minute, so nobody orders into an empty kitchen.
        </p>
      </div>
    </div>
  );
}

function Status({ board, timeZone }: { board: Board; timeZone: string }) {
  const { feed, live, trouble, now } = board;
  const on = live && !trouble && feed.state === "open";
  const words = !live
    ? "Not taking orders"
    : trouble
      ? "Not connected"
      : feed.state === "waiting"
        ? "New orders are on hold until you answer"
        : feed.state === "unpublished"
          ? "Your site isn't live yet"
          : (whyNotNow(feed, timeZone) ?? "Taking online orders");
  return (
    <p className="flex items-center gap-2.5 text-lg font-semibold">
      <span
        aria-hidden
        className={`size-3.5 rounded-full ${on ? "bg-[#7BE08A]" : "bg-[#FF8A7A]"}`}
      />
      <span role="status">{words}</span>
      <span suppressHydrationWarning>{clockTime(new Date(now), timeZone)}</span>
    </p>
  );
}

function Alerts({ board, slug }: { board: Board; slug: string }) {
  const { trouble, notice, setNotice } = board;
  if (trouble) {
    return (
      <div
        role="alert"
        className="mx-4 mb-4 rounded-2xl bg-[#C3203F] px-5 py-4 text-xl font-semibold"
      >
        {trouble === "signed_out" ? (
          <>
            This screen was signed out, so online orders are off.{" "}
            <a href={`/login?next=/board/${slug}`} className="underline">
              Sign in again
            </a>
          </>
        ) : (
          "No connection. New orders can't reach this screen, and online ordering stops by itself until it's back. Check the Wi-Fi."
        )}
      </div>
    );
  }
  return notice ? (
    <div
      role="status"
      className="mx-4 mb-4 flex items-center justify-between gap-4 rounded-2xl bg-white px-5 py-2 text-lg font-semibold text-[#1F1026]"
    >
      {notice}
      <button type="button" onClick={() => setNotice(null)} className="min-h-11 px-2 underline">
        OK
      </button>
    </div>
  ) : null;
}

function HeaderButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-12 rounded-xl border-2 border-white/50 px-4 text-lg font-semibold"
    >
      {children}
    </button>
  );
}

function Column({
  title,
  count,
  color,
  empty,
  children,
}: {
  title: string;
  count: number;
  color: string;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="lg:overflow-y-auto lg:overscroll-contain">
      <h2 className="mb-2.5 text-2xl font-extrabold" style={{ color }}>
        {title} ({count})
      </h2>
      {count === 0 && <p className="mb-3 text-white/70">{empty}</p>}
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

interface CardProps {
  order: OrderCard;
  board: Board;
  timeZone: string;
  onPrint: (order: OrderCard) => void;
  onRefuse: (order: OrderCard) => void;
}

function Dishes({ order }: { order: OrderCard }) {
  return (
    <>
      <ul>
        {order.items.map((i, n) => (
          <li key={n} className="mt-2.5 text-[1.35rem] leading-tight font-extrabold break-words">
            {i.qty} {i.name}
            {i.modifiers.length > 0 && (
              <span className="block text-lg font-semibold">
                {i.modifiers.map((m) => m.name).join(", ")}
              </span>
            )}
            {i.notes && <span className="block text-lg font-semibold">“{i.notes}”</span>}
          </li>
        ))}
      </ul>
      {order.notes && (
        <p className="mt-3 rounded-xl border-2 border-current px-3 py-2 text-lg leading-snug font-semibold break-words">
          “{order.notes}”
        </p>
      )}
    </>
  );
}

function Contact({ order, onPrint }: { order: OrderCard; onPrint: CardProps["onPrint"] }) {
  return (
    <p className="mt-3 flex flex-wrap items-center justify-between gap-x-4 font-semibold">
      <span>{formatCents(order.total_cents, order.currency)}, pays at pickup</span>
      <span className="flex gap-x-5">
        {order.phone && (
          <a href={telHref(order.phone)} className="flex min-h-11 items-center underline">
            Call<span className="sr-only"> {order.name}</span>
          </a>
        )}
        <button type="button" onClick={() => onPrint(order)} className="min-h-11 underline">
          Print
        </button>
      </span>
    </p>
  );
}

function NewCard({
  order,
  offers,
  board,
  timeZone,
  onPrint,
  onRefuse,
}: CardProps & { offers: number[] }) {
  const busy = board.busy.has(order.id);
  const late = minutesSince(order.created_at, board.now) >= 3;
  const yes =
    "min-h-16 flex-1 rounded-2xl bg-[#1F1026] text-2xl font-extrabold text-[#D4FF3A] disabled:opacity-50";
  return (
    <article
      aria-label={`New order ${order.number}, ${order.name}`}
      className={`rounded-[1.4rem] bg-[#D4FF3A] px-4.5 pt-4 pb-2 text-[#1F1026] ${late ? "board-late" : ""}`}
    >
      <p className="flex justify-between gap-4 text-lg font-semibold">
        <span className="min-w-0 break-words">
          {order.name}, no. {order.number}
        </span>
        <span className="shrink-0">{ago(order.created_at, board.now)}</span>
      </p>
      {order.pickup_time && (
        <p className="mt-1 text-xl font-extrabold">For {clockTime(order.pickup_time, timeZone)}</p>
      )}
      <Dishes order={order} />
      <Contact order={order} onPrint={onPrint} />
      <div className="mt-2">
        {order.pickup_time ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => board.move(order, "accepted")}
            className={`w-full ${yes}`}
          >
            Yes, for {clockTime(order.pickup_time, timeZone)}
          </button>
        ) : (
          <>
            <p className="mb-2 font-extrabold">Yes, ready in</p>
            <div className="flex gap-2">
              {offers.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  disabled={busy}
                  aria-label={`Accept, ready in ${minutes} minutes`}
                  onClick={() => board.move(order, "accepted", { minutes })}
                  className={yes}
                >
                  {minutes}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => onRefuse(order)}
        className="mt-1.5 min-h-12 w-full font-semibold underline"
      >
        Can&apos;t make it
      </button>
    </article>
  );
}

function CookingCard({ order, board, timeZone, onPrint, onRefuse }: CardProps) {
  const busy = board.busy.has(order.id);
  const due = order.ready_estimate ? Date.parse(order.ready_estimate) : null;
  const late = due !== null && due < board.now;
  return (
    <article
      aria-label={`Cooking order ${order.number}, ${order.name}`}
      className="rounded-[1.4rem] bg-white px-4.5 py-4 text-[#1F1026]"
    >
      <p className="flex justify-between gap-4 text-lg font-semibold">
        <span className="min-w-0 break-words">
          {order.name}, no. {order.number}
        </span>
        {order.ready_estimate && (
          <span className={`shrink-0 ${late ? "text-[#B3132F]" : ""}`}>
            {late ? "late, " : ""}by {clockTime(order.ready_estimate, timeZone)}
          </span>
        )}
      </p>
      <Dishes order={order} />
      <Contact order={order} onPrint={onPrint} />
      <button
        type="button"
        disabled={busy}
        onClick={() => board.move(order, "ready")}
        className="mt-2 min-h-15 w-full rounded-2xl bg-[#FFB52B] text-xl font-extrabold text-[#2E0B28] disabled:opacity-50"
      >
        It&apos;s ready
      </button>
      <div className="mt-1.5 flex justify-between gap-4 font-semibold">
        {due !== null && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              board.act(order.id, {
                do: "time",
                order: order.id,
                ready_at: new Date(Math.max(due, board.now) + 10 * 60_000).toISOString(),
              })
            }
            className="min-h-11 underline"
          >
            10 more minutes
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => onRefuse(order)}
          className="ml-auto min-h-11 underline"
        >
          Cancel order
        </button>
      </div>
    </article>
  );
}

function ReadyCard({ order, board, onPrint, onRefuse }: CardProps) {
  const busy = board.busy.has(order.id);
  return (
    <article
      aria-label={`Ready order ${order.number}, ${order.name}`}
      className="rounded-[1.4rem] bg-[#0F6B65] px-4.5 py-4"
    >
      <p className="flex justify-between gap-4 text-lg font-semibold">
        <span>No. {order.number}</span>
        <span>waiting {minutesSince(order.status_at, board.now)} min</span>
      </p>
      <p className="mt-1.5 text-[2.1rem] leading-none font-extrabold break-words">{order.name}</p>
      <Dishes order={order} />
      <Contact order={order} onPrint={onPrint} />
      <button
        type="button"
        disabled={busy}
        onClick={() => board.move(order, "completed")}
        className="mt-2 min-h-15 w-full rounded-2xl bg-white text-xl font-extrabold text-[#06302D] disabled:opacity-50"
      >
        Paid and picked up
      </button>
      <div className="mt-1.5 flex justify-between gap-4 font-semibold">
        <button
          type="button"
          disabled={busy}
          onClick={() => board.move(order, "accepted")}
          className="min-h-11 underline"
        >
          Not ready yet
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onRefuse(order)}
          className="min-h-11 underline"
        >
          Nobody came
        </button>
      </div>
    </article>
  );
}

const ENDED = { completed: "picked up", rejected: "turned down", cancelled: "cancelled" } as const;

function Recent({ board, timeZone }: { board: Board; timeZone: string }) {
  return (
    <details className="rounded-[1.4rem] border-2 border-white/30 px-4.5 py-1">
      <summary className="flex min-h-12 cursor-pointer items-center text-lg font-semibold">
        Done in the last hour ({board.feed.recent.length})
      </summary>
      <ul className="pb-2">
        {board.feed.recent.map((o) => (
          <li
            key={o.id}
            className="flex min-h-12 items-center justify-between gap-4 border-t border-white/20"
          >
            <span className="min-w-0 break-words">
              {o.name}, no. {o.number}, {ENDED[o.status as keyof typeof ENDED]}{" "}
              {clockTime(o.status_at, timeZone)}
            </span>
            {o.status === "completed" && (
              <button
                type="button"
                disabled={board.busy.has(o.id)}
                onClick={() => board.move(o, "ready")}
                className="min-h-11 shrink-0 font-semibold underline"
              >
                Put back
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="pb-2">
        <Link href="/admin" prefetch={false} target="_blank" className="underline">
          All orders are in your admin
        </Link>
      </p>
    </details>
  );
}

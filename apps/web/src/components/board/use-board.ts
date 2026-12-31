"use client";

import { boardFeedSchema, type BoardFeed, type OrderCard } from "@lowgear/ordering";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import type { BoardAct, BoardRequest } from "@/app/board/[slug]/feed/route";
import { Ring } from "./ring";

const EVERY = 5000;
/** Slower than this and the screen says so. The server stops new orders at 60 seconds. */
const LOST_AFTER = 20_000;
const URGENT_AFTER = 3 * 60_000;

const answerSchema = z.object({ moved: z.boolean(), feed: boardFeedSchema });

export type Trouble = "offline" | "signed_out" | null;

/** Browsers slow down timers in a tab nobody is looking at. A worker's keep time. */
function ticker(tick: () => void): () => void {
  try {
    const source = URL.createObjectURL(
      new Blob([`setInterval(() => postMessage(0), ${EVERY})`], { type: "text/javascript" }),
    );
    const worker = new Worker(source);
    worker.onmessage = tick;
    return () => {
      worker.terminate();
      URL.revokeObjectURL(source);
    };
  } catch {
    const timer = setInterval(tick, EVERY);
    return () => clearInterval(timer);
  }
}

function newSession(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

export function useBoard(slug: string, restaurant: string, first: BoardFeed) {
  const [feed, setFeed] = useState(first);
  /** Server time minus this device's, because a tablet's clock is often wrong. */
  const [ahead, setAhead] = useState(0);
  const [now, setNow] = useState(() => Date.parse(first.now));
  const [trouble, setTrouble] = useState<Trouble>(null);
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);

  const ring = useRef<Ring | null>(null);
  const session = useRef("");
  const liveNow = useRef(false);
  const lastGood = useRef(0);
  const asked = useRef(0);
  const shown = useRef(0);

  const goLive = useCallback((on: boolean) => {
    liveNow.current = on;
    setLive(on);
  }, []);

  const sync = useCallback(
    async (act?: BoardAct): Promise<boolean> => {
      const turn = ++asked.current;
      session.current ||= newSession();
      const request: BoardRequest = {
        restaurant,
        session: session.current,
        live: liveNow.current,
        act,
      };
      const response = await fetch(`/board/${slug}/feed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(12_000),
      });
      if (response.status === 401 || response.status === 403) {
        setTrouble("signed_out");
        throw new Error("signed out");
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const answer = answerSchema.parse(await response.json());
      lastGood.current = Date.now();
      setTrouble(null);
      // An older answer that arrives late must not put back what a newer one changed.
      if (turn > shown.current) {
        shown.current = turn;
        setFeed(answer.feed);
        setAhead(Date.parse(answer.feed.now) - Date.now());
      }
      return answer.moved;
    },
    [restaurant, slug],
  );

  // Get the orders, over and over.
  useEffect(() => {
    lastGood.current = Date.now();
    const tick = () => {
      sync().catch(() => {
        if (Date.now() - lastGood.current > LOST_AFTER) {
          setTrouble((t) => t ?? "offline");
        }
      });
    };
    tick();
    const stop = ticker(tick);
    addEventListener("online", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stop();
      removeEventListener("online", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [sync]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() + ahead), 1000);
    return () => clearInterval(timer);
  }, [ahead]);

  // Ring until every new order has an answer.
  const waiting = feed.orders.filter((o) => o.status === "pending");
  const oldest = Math.min(...waiting.map((o) => Date.parse(o.created_at)));
  const sound = !waiting.length ? null : now - oldest > URGENT_AFTER ? "urgent" : "calm";
  useEffect(() => {
    if (!live) return;
    ring.current?.set(sound).catch(() => goLive(false));
  }, [live, sound, now, goLive]);
  useEffect(() => () => ring.current?.stop(), []);

  // Keep the screen from going to sleep.
  useEffect(() => {
    if (!live) return;
    let lock: WakeLockSentinel | null = null;
    const hold = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then(
        (l) => (lock = l),
        () => {},
      );
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, [live]);

  /** Has to be called from a tap, or the browser won't allow the sound. */
  const start = async (): Promise<boolean> => {
    ring.current ??= new Ring();
    try {
      await ring.current.start();
    } catch {
      return false;
    }
    goLive(true);
    sync().catch(() => setTrouble((t) => t ?? "offline"));
    return true;
  };

  /** Keeps trying, because a tap in a busy kitchen must not get lost. */
  const act = async (id: string, request: BoardAct, done: string | null = null) => {
    setNotice(null);
    setBusy((b) => new Set(b).add(id));
    let failed = true;
    for (const wait of [0, 800, 2000, 4000]) {
      await new Promise((resolve) => setTimeout(resolve, wait));
      try {
        const moved = await sync(request);
        setNotice(moved ? done : "That order was already changed on another screen.");
        failed = false;
        break;
      } catch {
        // Next try, unless that was the last one.
      }
    }
    if (failed) setNotice("That didn't go through. Check the internet, then try again.");
    setBusy((b) => {
      const next = new Set(b);
      next.delete(id);
      return next;
    });
    return !failed;
  };

  const move = (
    order: OrderCard,
    to: OrderCard["status"],
    more: { minutes?: number; why?: OrderCard["reason"] } = {},
  ) =>
    act(order.id, {
      do: "move",
      order: order.id,
      from: order.status,
      to,
      minutes: more.minutes,
      why: more.why ?? undefined,
    });

  return { feed, now, trouble, live, busy, notice, setNotice, start, act, move, refresh: sync };
}
export type Board = ReturnType<typeof useBoard>;

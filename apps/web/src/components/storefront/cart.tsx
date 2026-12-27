"use client";

import {
  addToCart,
  cartLineSchema,
  formatCents,
  isSoldOut,
  MAX_QUANTITY,
  priceCart,
  type CartLine,
  type Menu,
  type MenuItem,
} from "@lowgear/ordering";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DishDialog } from "./dish-dialog";

interface CartContext extends ReturnType<typeof priceCart> {
  menu: Menu;
  soldOut: ReadonlySet<string>;
  paused: boolean;
  countOf: (itemId: string) => number;
  open: (item: MenuItem) => void;
  /** Adds straight away, or opens the dish when it needs choices. */
  quickAdd: (item: MenuItem) => void;
  setQuantity: (lineId: string, quantity: number) => void;
}

const Context = createContext<CartContext | null>(null);

export function useCart(): CartContext {
  const cart = useContext(Context);
  if (!cart) throw new Error("useCart needs a CartProvider above it");
  return cart;
}

const EMPTY = "[]";
const CHANGED = "lowgear-cart";
/** Used when the browser blocks storage, such as in some private windows. */
const memory = new Map<string, string>();

/** Saved carts come from the browser, so anything that doesn't fit is thrown away. */
function parseCart(raw: string): CartLine[] {
  try {
    return cartLineSchema.array().max(100).parse(JSON.parse(raw));
  } catch {
    return [];
  }
}

function useSavedCart(slug: string) {
  const key = `lowgear-cart-${slug}`;
  const read = useCallback(() => {
    try {
      return localStorage.getItem(key) ?? EMPTY;
    } catch {
      return memory.get(key) ?? EMPTY;
    }
  }, [key]);
  const subscribe = useCallback((notify: () => void) => {
    addEventListener("storage", notify);
    addEventListener(CHANGED, notify);
    return () => {
      removeEventListener("storage", notify);
      removeEventListener(CHANGED, notify);
    };
  }, []);
  const raw = useSyncExternalStore(subscribe, read, () => EMPTY);
  const lines = useMemo(() => parseCart(raw), [raw]);
  const update = useCallback(
    (change: (lines: CartLine[]) => CartLine[]) => {
      const next = JSON.stringify(change(parseCart(read())));
      try {
        localStorage.setItem(key, next);
      } catch {
        memory.set(key, next);
      }
      dispatchEvent(new Event(CHANGED));
    },
    [key, read],
  );
  return [lines, update] as const;
}

export function CartProvider({
  slug,
  menu,
  soldOutIds,
  paused,
  children,
}: {
  slug: string;
  menu: Menu;
  soldOutIds: string[];
  paused: boolean;
  children: ReactNode;
}) {
  const [lines, update] = useSavedCart(slug);
  const [dish, setDish] = useState<MenuItem | null>(null);
  const [said, setSaid] = useState("");
  const soldOut = useMemo(() => new Set(soldOutIds), [soldOutIds]);
  const priced = useMemo(() => priceCart(menu, soldOut, lines), [menu, soldOut, lines]);

  const add = (item: MenuItem, line: Omit<CartLine, "id" | "itemId">) => {
    // Not randomUUID: browsers only offer it on secure pages.
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    update((now) => addToCart(now, { ...line, id, itemId: item.id }));
    setSaid(`${item.name} added to your order`);
  };

  const cart: CartContext = {
    ...priced,
    menu,
    soldOut,
    paused,
    countOf: (itemId) =>
      priced.lines.reduce((n, p) => (p.line.itemId === itemId ? n + p.line.quantity : n), 0),
    open: setDish,
    quickAdd: (item) => {
      if (item.modifier_groups.some((g) => g.min_select > 0)) setDish(item);
      else add(item, { optionIds: [], quantity: 1, notes: "" });
    },
    setQuantity: (lineId, quantity) =>
      update((now) =>
        quantity < 1
          ? now.filter((l) => l.id !== lineId)
          : now.map((l) =>
              l.id === lineId ? { ...l, quantity: Math.min(quantity, MAX_QUANTITY) } : l,
            ),
      ),
  };

  return (
    <Context value={cart}>
      {children}
      <p role="status" className="sr-only">
        {said}
      </p>
      {dish && (
        <DishDialog
          key={dish.id}
          item={dish}
          soldOut={soldOut}
          paused={paused}
          onClose={() => setDish(null)}
          onAdd={(line) => {
            add(dish, line);
            setDish(null);
          }}
        />
      )}
    </Context>
  );
}

/** Opens a dish. Renders as plain text styling, so callers bring their own look. */
export function DishButton({
  item,
  className,
  children,
}: {
  item: MenuItem;
  className?: string;
  children: ReactNode;
}) {
  const { open } = useCart();
  return (
    <button
      type="button"
      onClick={() => open(item)}
      className={`flex flex-col justify-start text-left ${className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function AddButton({
  item,
  className,
  children,
}: {
  item: MenuItem;
  className?: string;
  /** What the button says before anything is added. */
  children: ReactNode;
}) {
  const { quickAdd, countOf, soldOut, paused } = useCart();
  const gone = isSoldOut(item, soldOut);
  const count = countOf(item.id);
  if (gone || paused) {
    return (
      <span className="inline-flex min-h-11 items-center px-3 text-base font-bold">
        {gone ? "Sold out" : "Paused"}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => quickAdd(item)}
      aria-label={count ? `Add another ${item.name}, ${count} in your order` : `Add ${item.name}`}
      className={className}
    >
      {count ? count : children}
    </button>
  );
}

/** Stays at the bottom of the screen once something is in the order. */
export function OrderBar({ base }: { base: string }) {
  const { count, subtotalCents, menu } = useCart();
  const onOrderPage = usePathname().endsWith("/order");
  if (count === 0 || onOrderPage) return null;
  return (
    <div className="sticky bottom-0 z-20 bg-deep px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Link
        href={`${base}/order`}
        className="mx-auto flex min-h-14 max-w-xl items-center justify-between gap-4 rounded-site bg-button px-5 text-lg font-bold text-on-button"
      >
        <span>
          View order ({count}
          <span className="sr-only"> {count === 1 ? "dish" : "dishes"}</span>)
        </span>
        <span>{formatCents(subtotalCents, menu.currency)}</span>
      </Link>
    </div>
  );
}

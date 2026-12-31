import { useCallback, useSyncExternalStore } from "react";

const CHANGED = "lowgear-saved";
/** Used when the browser blocks storage, such as in some private windows. */
const memory = new Map<string, string>();

export function readSaved(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

/** Null forgets it. */
export function writeSaved(key: string, value: string | null) {
  memory.delete(key);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    if (value !== null) memory.set(key, value);
  }
  dispatchEvent(new Event(CHANGED));
}

/** Follows a saved value, also when another tab changes it. Null on the server. */
export function useSaved(key: string): string | null {
  const subscribe = useCallback((notify: () => void) => {
    addEventListener("storage", notify);
    addEventListener(CHANGED, notify);
    return () => {
      removeEventListener("storage", notify);
      removeEventListener(CHANGED, notify);
    };
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => readSaved(key),
    () => null,
  );
}

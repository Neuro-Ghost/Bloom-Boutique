"use client";

import { useMemo, useSyncExternalStore } from "react";
import { Heart } from "lucide-react";

const KEY = "bloom-wishlist";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function parse(raw: string): string[] {
  try {
    const ids = JSON.parse(raw);
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

function toggle(id: string) {
  const ids = parse(read());
  const next = ids.includes(id) ? ids.filter((i) => i !== id) : [id, ...ids];
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage can be blocked in private browsing; saving is then unavailable.
  }
  listeners.forEach((listener) => listener());
}

/** Saved product ids, newest first. Kept in this browser only. */
export function useWishlist(): string[] {
  const raw = useSyncExternalStore(subscribe, read, () => "[]");
  return useMemo(() => parse(raw), [raw]);
}

const never = () => () => {};

/** False until the saved list has been read from the browser. */
export function useWishlistLoaded(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}

export function WishlistButton({
  productId,
  name,
  className = "",
}: {
  productId: string;
  name: string;
  className?: string;
}) {
  const saved = useWishlist().includes(productId);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save ${name}`}
      onClick={() => toggle(productId)}
      className={`flex size-11 items-center justify-center rounded-full transition-colors ${className}`}
    >
      <Heart
        key={String(saved)}
        className={`size-5 ${saved ? "badge-pop fill-current" : ""}`}
      />
    </button>
  );
}

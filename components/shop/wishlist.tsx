"use client";

import { useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Heart } from "lucide-react";
import { buzz } from "@/lib/haptics";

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

export function setSaved(id: string, saved: boolean) {
  const others = parse(read()).filter((i) => i !== id);
  const next = saved ? [id, ...others] : others;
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
  const [bursts, setBursts] = useState(0);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save ${name}`}
      onClick={() => {
        if (!saved) {
          setBursts((n) => n + 1);
          buzz();
        }
        setSaved(productId, !saved);
      }}
      className={`relative flex size-11 items-center justify-center rounded-full transition-colors ${className}`}
    >
      <Heart
        key={String(saved)}
        className={`size-5 ${saved ? "badge-pop fill-current" : ""}`}
      />
      {saved && bursts > 0 && (
        <span key={bursts} aria-hidden="true" className="pointer-events-none absolute inset-0">
          {Array.from({ length: 8 }, (_, i) => (
            <span
              key={i}
              className="petal-fly petal-mask absolute top-1/2 left-1/2 size-4 bg-accent"
              style={{ "--turn": `${i * 45 + 12}deg` } as CSSProperties}
            />
          ))}
        </span>
      )}
    </button>
  );
}

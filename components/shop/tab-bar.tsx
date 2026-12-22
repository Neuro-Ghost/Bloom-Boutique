"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, ShoppingBag, Store } from "lucide-react";
import { hasTabBar } from "@/lib/tab-bar";
import { useCart } from "./cart-provider";
import { PETAL_BOX, PETALS } from "./tulip";
import { useWishlist } from "./wishlist";

const tabClass =
  "relative flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs aria-[current]:font-semibold aria-[current]:text-primary";

function Count({ value }: { value: number }) {
  if (value === 0) return null;
  return (
    <span
      key={value}
      aria-hidden="true"
      className="badge-pop absolute top-1.5 left-1/2 ml-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-medium text-primary-foreground tabular-nums"
    >
      {value}
    </span>
  );
}

/** The shop within reach of a thumb. */
export function TabBar() {
  const pathname = usePathname();
  const { totalItems, setOpen } = useCart();
  const saved = useWishlist().length;
  if (!hasTabBar(pathname)) return null;

  const current = (href: string) => (pathname === href ? "page" : undefined);

  return (
    <nav
      aria-label="Quick links"
      className="tab-bar fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto flex max-w-lg px-1">
        <Link href="/" aria-current={current("/")} className={tabClass}>
          <Home className="size-5" aria-hidden="true" />
          Home
        </Link>
        <Link
          href="/shop"
          prefetch
          aria-current={current("/shop")}
          className={tabClass}
        >
          <Store className="size-5" aria-hidden="true" />
          Shop
        </Link>
        <Link href="/swipe" aria-current={current("/swipe")} className={tabClass}>
          <span className="absolute -top-5 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground ring-4 ring-background">
            <svg
              viewBox={PETAL_BOX}
              className="size-8"
              fill="none"
              stroke="currentColor"
              strokeWidth="22"
              aria-hidden="true"
            >
              <path d={PETALS[0]} fill="#fbe0d1" fillOpacity="0.45" />
              <path d={PETALS[1]} fill="#fbe0d1" />
            </svg>
          </span>
          <span className="mt-6">Swipe</span>
        </Link>
        <Link
          href="/wishlist"
          aria-current={current("/wishlist")}
          aria-label={`Saved, ${saved}`}
          className={tabClass}
        >
          <Heart
            className={`size-5 ${saved > 0 ? "fill-accent" : ""}`}
            aria-hidden="true"
          />
          Saved
          <Count value={saved} />
        </Link>
        <button
          type="button"
          data-bag
          aria-label={`Bag, ${totalItems} ${totalItems === 1 ? "item" : "items"}`}
          onClick={() => setOpen(true)}
          className={tabClass}
        >
          <ShoppingBag className="size-5" aria-hidden="true" />
          Bag
          <Count value={totalItems} />
        </button>
      </div>
    </nav>
  );
}

"use client";

import Link from "next/link";
import { Product, Category } from "@prisma/client";
import { buttonVariants } from "@/components/ui/button";
import { ProductCard } from "./product-card";
import { Tulip } from "./tulip";
import { useWishlist, useWishlistLoaded } from "./wishlist";

export function WishlistGrid({
  products,
}: {
  products: (Product & { category: Category | null })[];
}) {
  const loaded = useWishlistLoaded();
  const saved = useWishlist().flatMap(
    (id) => products.find((p) => p.id === id) ?? []
  );

  if (!loaded) return <div className="min-h-[50vh]" aria-busy="true" />;

  if (saved.length === 0) {
    return (
      <div className="flex flex-col items-start gap-5 rounded-2xl bg-secondary p-8 md:p-12">
        <Tulip className="h-32 text-ring" />
        <p className="max-w-prose text-lg">
          Tap the heart on anything you like and it will wait for you here, on
          this device.
        </p>
        <Link
          href="/shop"
          className={buttonVariants({ size: "lg", className: "rounded-full px-7" })}
        >
          Browse the collection
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
      {saved.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

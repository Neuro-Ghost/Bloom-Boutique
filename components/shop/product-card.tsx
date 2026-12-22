"use client";

import { ViewTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { Product, Category } from "@prisma/client";
import { colorAvailable } from "@/lib/stock";
import { parseColorHexes, resolveSwatchStyle } from "@/lib/colors";
import { rememberPhoto } from "@/lib/last-photo";
import { firstImage, parseList } from "@/lib/product";
import { Price } from "./price";
import { QuickAdd } from "./quick-add";
import { WishlistButton } from "./wishlist";

interface ProductCardProps {
  product: Product & { category: Category | null };
  /** Turn off when the same product is already on the page. */
  morph?: boolean;
}

const SIZES = "(min-width: 1024px) 25vw, 50vw";

export function ProductCard({ product, morph = true }: ProductCardProps) {
  const secondUrl = parseList(product.images)[1];
  const sizes = parseList(product.sizes);
  const colorHexes = parseColorHexes(product.colorHexes);
  const colors = parseList(product.colors).filter((c) =>
    colorAvailable(product, c, sizes)
  );

  return (
    <article className="group">
      <div className="relative">
        <ViewTransition
          name={morph ? `photo-${product.id}` : undefined}
          share="morph"
          update="morph"
          default="none"
        >
          <Link
            href={`/product/${product.slug}`}
            tabIndex={-1}
            aria-hidden="true"
            onClick={(e) => rememberPhoto(product.id, e.currentTarget)}
            className="relative block aspect-[2/3] overflow-hidden rounded-xl bg-secondary"
          >
            <Image
              src={firstImage(product)}
              alt=""
              fill
              sizes={SIZES}
              className={`object-cover ${product.soldOut ? "opacity-60" : ""}`}
            />
            {secondUrl && !product.soldOut && (
              <Image
                src={secondUrl}
                alt=""
                fill
                sizes={SIZES}
                className="hidden object-cover opacity-0 transition-opacity duration-500 lg:block lg:group-hover:opacity-100"
              />
            )}
            {(product.soldOut || product.onSale) && (
              <span
                className={`absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-medium ${
                  product.soldOut
                    ? "bg-background text-foreground"
                    : "bg-primary text-primary-foreground"
                }`}
              >
                {product.soldOut ? "Sold out" : "Sale"}
              </span>
            )}
          </Link>
        </ViewTransition>
        <WishlistButton
          productId={product.id}
          name={product.name}
          className="absolute top-1.5 right-1.5 text-white drop-shadow-[0_1px_3px_rgb(0_0_0/0.7)] hover:text-accent"
        />
        {!product.soldOut && <QuickAdd product={product} />}
      </div>

      <div className="pt-3">
        <h3 className="font-heading text-base leading-snug sm:text-lg">
          <Link
            href={`/product/${product.slug}`}
            className="underline-offset-4 hover:underline"
          >
            {product.name}
          </Link>
        </h3>
        <Price product={product} className="mt-1 text-sm sm:text-base" />
        {product.showColorDots && colors.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5">
            {colors.slice(0, 4).map((color) => (
              <span
                key={color}
                title={color}
                className="size-3.5 rounded-full border border-black/15"
                style={resolveSwatchStyle(color, colorHexes)}
              />
            ))}
            {colors.length > 4 && (
              <span className="text-xs text-muted-foreground">
                +{colors.length - 4}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

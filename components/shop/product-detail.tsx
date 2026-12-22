"use client";

import { ReactNode, useRef, useState, ViewTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { Product, Category } from "@prisma/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { withText, type MessageChannel } from "@/lib/contact";
import { parseColorHexes, parseDualHexes } from "@/lib/colors";
import { DELIVERY_ZONES } from "@/lib/delivery";
import { flyToBag } from "@/lib/fly-to-bag";
import { lastPhoto } from "@/lib/last-photo";
import { parseList, PLACEHOLDER_IMAGE } from "@/lib/product";
import { useCart } from "./cart-provider";
import { Lightbox } from "./lightbox";
import { MobileActionBar } from "./mobile-action-bar";
import { Price } from "./price";
import { ProductCard } from "./product-card";
import { useVariant, VariantPicker } from "./variant-picker";
import { WishlistButton } from "./wishlist";

type ProductWithCategory = Product & { category: Category | null };
type MeasurementRow = { label: string; value: string };

function Panel({
  title,
  open,
  children,
}: {
  title: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group border-b">
      <summary className="flex min-h-14 cursor-pointer items-center justify-between font-medium">
        {title}
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-5 leading-relaxed text-muted-foreground">{children}</div>
    </details>
  );
}

export function ProductDetail({
  product,
  relatedProducts,
  channel,
}: {
  product: ProductWithCategory;
  relatedProducts: ProductWithCategory[];
  channel: MessageChannel | null;
}) {
  const { addItem, setOpen } = useCart();
  const variant = useVariant(product);
  const [quantity, setQuantity] = useState(1);
  const [slide, setSlide] = useState(0);
  const [zoomed, setZoomed] = useState<number | null>(null);
  const galleryRef = useRef<HTMLUListElement>(null);

  const colorImages = JSON.parse(product.colorImages || "{}") as Record<string, string>;
  const measurements = JSON.parse(product.measurements || "[]") as MeasurementRow[];
  const images = [
    ...new Set([...parseList(product.images), ...Object.values(colorImages)]),
  ].filter(Boolean);
  if (images.length === 0) images.push(PLACEHOLDER_IMAGE);

  // Stock 0 on a product that is not sold out means nobody counted it.
  const maxQuantity = product.stock > 0 ? product.stock : 99;
  const { soldOut, size, color } = variant;
  const buttonLabel = soldOut ? "Sold out" : "Add to bag";

  const showImage = (index: number) => {
    const gallery = galleryRef.current;
    const target = gallery?.children[index] as HTMLElement | undefined;
    if (!gallery || !target) return;
    if (gallery.scrollWidth > gallery.clientWidth) {
      gallery.scrollTo({ left: target.offsetLeft, behavior: "smooth" });
    } else {
      target.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  };

  const pickColor = (next: string) => {
    variant.setColor(next);
    const index = images.indexOf(colorImages[next]);
    if (index >= 0) showImage(index);
  };

  const addToBag = async () => {
    const gallery = galleryRef.current;
    // The slide on show on phones, else the first photo still in view.
    const photos = [...(gallery?.querySelectorAll("img") ?? [])];
    const photo =
      gallery && gallery.scrollWidth > gallery.clientWidth
        ? photos[slide]
        : photos.find((img) => img.getBoundingClientRect().bottom > 200);
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image: (color && colorImages[color]) || images[0],
      quantity,
      size,
      color,
    });
    await flyToBag(photo);
    setOpen(true);
  };

  const message = [
    soldOut
      ? `Hello, will ${product.name.trim()} be back in stock?`
      : `Hello, I would like to order ${product.name.trim()}.`,
    color && `Color: ${color}`,
    size && `Size: ${size}`,
    !soldOut && `Quantity: ${quantity}`,
    `https://www.bloombyreem.store/product/${product.slug}`,
  ]
    .filter(Boolean)
    .join("\n");

  // Only set when coming from a product card, never on a first load.
  const arrivedWith = lastPhoto(product.id);

  // The page takes on a hint of the chosen color.
  const tint = color
    ? parseDualHexes(color, parseColorHexes(product.colorHexes))[0]
    : "transparent";

  return (
    <div
      className="transition-colors duration-700"
      style={{
        backgroundColor: `color-mix(in oklab, ${tint} 13%, var(--background))`,
      }}
    >
      <div className="container mx-auto pb-32 md:px-6 md:pt-8 lg:pb-24">
        <nav
          aria-label="Breadcrumb"
          className="hidden items-center gap-2 pb-4 text-sm text-muted-foreground md:flex"
        >
          <Link href="/shop" className="inline-flex min-h-11 items-center hover:underline">
            Shop
          </Link>
          {product.category && (
            <>
              <span aria-hidden="true">/</span>
              <Link
                href={`/shop?category=${product.category.slug}`}
                className="inline-flex min-h-11 items-center hover:underline"
              >
                {product.category.name}
              </Link>
            </>
          )}
        </nav>

        <div className="lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14">
          <div className="relative">
            <ul
              ref={galleryRef}
              onScroll={(e) =>
                setSlide(
                  Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth)
                )
              }
              className={`no-scrollbar relative flex snap-x snap-mandatory overflow-x-auto lg:grid lg:gap-3 lg:overflow-visible ${
                images.length > 1 ? "lg:grid-cols-2" : ""
              }`}
            >
              {images.map((image, i) => (
                <ViewTransition
                  key={image}
                  name={i === 0 ? `photo-${product.id}` : undefined}
                  share="morph"
                  default="none"
                >
                  <li
                    style={
                      i === 0 && arrivedWith
                        ? { backgroundImage: `url("${arrivedWith}")` }
                        : undefined
                    }
                    className={`${i === 0 && arrivedWith ? "arriving " : ""}relative w-full shrink-0 snap-center overflow-hidden bg-secondary bg-cover bg-center md:rounded-xl ${
                      images.length % 2 === 1 && i === 0 && images.length > 1
                        ? "aspect-[2/3] lg:col-span-2 lg:aspect-[4/5]"
                        : "aspect-[2/3]"
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={`Enlarge photo ${i + 1}`}
                      onClick={() => setZoomed(i)}
                      className="absolute inset-0 z-10 cursor-zoom-in rounded-xl focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
                    />
                    <Image
                      src={image}
                      alt={
                        images.length > 1
                          ? `${product.name}, photo ${i + 1} of ${images.length}`
                          : product.name
                      }
                      fill
                      preload={i === 0}
                      sizes={
                        images.length === 1 || (images.length % 2 === 1 && i === 0)
                          ? "(min-width: 1024px) 55vw, 100vw"
                          : "(min-width: 1024px) 28vw, 100vw"
                      }
                      className="object-cover"
                    />
                  </li>
                </ViewTransition>
              ))}
            </ul>
            {images.length > 1 && (
              <p
                aria-hidden="true"
                className="absolute right-4 bottom-4 rounded-full bg-background px-3 py-1 text-xs tabular-nums lg:hidden"
              >
                {slide + 1} / {images.length}
              </p>
            )}
          </div>

          <div className="px-4 pt-6 md:px-0 lg:sticky lg:top-24 lg:self-start lg:pt-0">
            <div className="flex items-start justify-between gap-3">
              <h1 className="font-heading text-3xl leading-tight text-balance md:text-5xl">
                {product.name}
              </h1>
              <WishlistButton
                productId={product.id}
                name={product.name}
                className="shrink-0 bg-secondary hover:bg-accent"
              />
            </div>
            <Price product={product} className="mt-3 text-xl" />
            {!product.soldOut && product.stock > 0 && product.stock <= 3 && (
              <p className="mt-2 font-medium text-destructive">
                Only {product.stock} left
              </p>
            )}
            {product.description && (
              <p className="mt-5 max-w-prose leading-relaxed text-muted-foreground">
                {product.description}
              </p>
            )}

            <div className="mt-8">
              <VariantPicker
                product={product}
                variant={{ ...variant, setColor: pickColor }}
              />
            </div>

            <div className="mt-8 flex gap-3">
              <div className="flex items-center rounded-full border border-input">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => q - 1)}
                  className="flex size-12 items-center justify-center disabled:opacity-35"
                >
                  <Minus className="size-4" />
                </button>
                <span aria-live="polite" className="w-6 text-center tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity >= maxQuantity}
                  onClick={() => setQuantity((q) => q + 1)}
                  className="flex size-12 items-center justify-center disabled:opacity-35"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <Button
                size="lg"
                className="hidden flex-1 rounded-full text-base lg:flex"
                disabled={soldOut}
                onClick={addToBag}
              >
                {buttonLabel}
              </Button>
            </div>
            {channel && (
              <a
                href={withText(channel, message)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "mt-3 w-full rounded-full text-base",
                })}
              >
                {soldOut
                  ? `Ask about this on ${channel.label}`
                  : channel.label === "WhatsApp"
                    ? "Order on WhatsApp"
                    : "Ask us on Instagram"}
              </a>
            )}

            <div className="mt-10 border-t">
              {measurements.length > 0 && (
                <Panel title="Measurements" open>
                  <p className="text-sm">
                    Measured flat, edge to edge on one side.
                  </p>
                  <dl className="mt-3 divide-y">
                    {measurements.map((row, i) => (
                      <div key={i} className="flex justify-between gap-4 py-2">
                        <dt>{row.label}</dt>
                        <dd className="font-medium text-foreground tabular-nums">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Panel>
              )}
              {(product.fabric || product.careInstructions) && (
                <Panel title="Fabric and care">
                  {product.fabric && <p>{product.fabric}</p>}
                  {product.careInstructions && (
                    <p className="mt-2 whitespace-pre-line">
                      {product.careInstructions}
                    </p>
                  )}
                </Panel>
              )}
              <Panel title="Delivery and returns">
                <p>
                  {Object.values(DELIVERY_ZONES)
                    .map((z) => `${z.label}: $${z.fee.toFixed(2)}.`)
                    .join(" ")}{" "}
                  Pay cash when your order arrives.
                </p>
                <p className="mt-2">
                  All sales are final, so please check your size before ordering.{" "}
                  <Link href="/contact" className="underline underline-offset-4">
                    Ask us about sizing
                  </Link>
                </p>
              </Panel>
            </div>
          </div>
        </div>

        {relatedProducts.length > 0 && (
          <section className="mt-20 px-4 md:mt-28 md:px-0">
            <h2 className="mb-8 font-heading text-3xl md:text-4xl">
              You may also like
            </h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        <Lightbox
          images={images}
          name={product.name}
          index={zoomed}
          onClose={() => setZoomed(null)}
        />

        <MobileActionBar
          summaryLabel={[color, size].filter(Boolean).join(", ") || "Price"}
          summaryValue={`$${(product.price * quantity).toFixed(2)}`}
          actionLabel={buttonLabel}
          disabled={soldOut}
          onAction={addToBag}
        />
      </div>
    </div>
  );
}

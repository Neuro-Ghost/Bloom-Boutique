import Link from "next/link";
import type { Product } from "@prisma/client";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { colorGroups, parseColorHexes, parseDualHexes } from "@/lib/colors";
import { firstAvailableVariant } from "@/lib/stock";
import { DELIVERY_ZONES } from "@/lib/delivery";
import { parseList, PLACEHOLDER_IMAGE } from "@/lib/product";
import { getSettings } from "@/lib/settings";
import { BloomHero, type HeroPanel } from "@/components/shop/bloom-hero";
import { CategoryIndex } from "@/components/shop/category-index";
import { ColorStory, type ColorChapter } from "@/components/shop/color-story";
import { Garden, type GardenPiece } from "@/components/shop/garden";
import { Lookbook } from "@/components/shop/lookbook";
import { ProductCard } from "@/components/shop/product-card";
import { Reveal } from "@/components/shop/reveal";

export const revalidate = 30;

const photosOf = (product: { images: string }) =>
  parseList(product.images).filter((image) => image !== PLACEHOLDER_IMAGE);

type Piece = Pick<
  Product,
  "slug" | "name" | "price" | "images" | "colors" | "colorImages" | "soldOut"
>;

/** Up to three pieces per color, each photographed in that color. */
function getColorChapters(products: Piece[]): ColorChapter[] {
  const available = products.filter((p) => !p.soldOut);
  return colorGroups(available.flatMap((p) => parseList(p.colors)))
    .map(({ name, swatch }) => ({
      name,
      swatch,
      pieces: available
        .flatMap((p) => {
          const colors = parseList(p.colors);
          const match = colors.find((c) =>
            colorGroups([c]).some((group) => group.name === name)
          );
          if (!match) return [];
          const byColor = JSON.parse(p.colorImages || "{}") as Record<
            string,
            string
          >;
          const photo =
            byColor[match] || (colors.length === 1 ? photosOf(p)[0] : undefined);
          return photo
            ? [{ slug: p.slug, name: p.name, price: p.price, photo }]
            : [];
        })
        .slice(0, 3),
    }))
    .filter((chapter) => chapter.pieces.length > 0)
    .sort((a, b) => b.pieces.length - a.pieces.length);
}

/** One flower per product, in the color that would go in the bag. */
function getGarden(products: (Product & { category: { name: string } | null })[]) {
  return products
    .filter((p) => !p.soldOut)
    .flatMap((p): GardenPiece[] => {
      const { size, color } = firstAvailableVariant(
        p,
        parseList(p.sizes),
        parseList(p.colors)
      );
      const byColor = JSON.parse(p.colorImages || "{}") as Record<string, string>;
      const photo = byColor[color] || photosOf(p)[0];
      if (!photo) return [];
      return [
        {
          id: p.id,
          slug: p.slug,
          name: p.name,
          price: p.price,
          photo,
          category: p.category?.name ?? "",
          petals: color
            ? parseDualHexes(color, parseColorHexes(p.colorHexes))
            : ["#f6c3a8", "#fbe0d1"],
          size: size || undefined,
          color: color || undefined,
        },
      ];
    })
    .slice(0, 24);
}

/** Lays the catalogue out so the same photo never appears twice on the page. */
async function getHomeData() {
  const [all, categories, settings] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      include: { category: true },
      orderBy: [{ soldOut: "asc" }, { featured: "desc" }, { createdAt: "desc" }],
    }),
    prisma.category.findMany({
      where: { products: { some: { active: true } } },
      orderBy: { name: "asc" },
    }),
    getSettings(),
  ]);

  const favorites = all.slice(0, 4);
  const sale = all.filter((p) => p.onSale && !p.soldOut).slice(0, 4);
  const shown = new Set([...favorites, ...sale].map((p) => p.id));
  const usedPhotos = new Set(
    [...favorites, ...sale].flatMap((p) => photosOf(p).slice(0, 1))
  );

  // One piece per category for the opening, so it shows the range.
  const hero: { product: (typeof all)[number]; photo: string }[] = [];
  for (const product of all) {
    const photo = photosOf(product)[0];
    if (hero.length === 3) break;
    if (!photo || product.soldOut || shown.has(product.id)) continue;
    if (hero.some((h) => h.product.categoryId === product.categoryId)) continue;
    hero.push({ product, photo });
    shown.add(product.id);
    usedPhotos.add(photo);
  }

  // Second photos of pieces not seen yet, so the row shows something new.
  const looks = all
    .filter((p) => !shown.has(p.id) && !p.soldOut && photosOf(p).length > 1)
    .slice(0, 7)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      price: p.price,
      photo: photosOf(p)[1],
    }));
  looks.forEach((look) => usedPhotos.add(look.photo));

  const tiles = categories.map((category) => {
    const photo =
      category.image ||
      all
        .filter((p) => p.categoryId === category.id)
        .flatMap(photosOf)
        .find((image) => !usedPhotos.has(image));
    if (photo) usedPhotos.add(photo);
    return { ...category, photo };
  });

  return {
    favorites,
    sale,
    hero,
    looks,
    tiles,
    chapters: getColorChapters(all),
    garden: getGarden(all),
    settings,
  };
}

function SectionHeading({
  title,
  href,
  linkLabel,
}: {
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-1 md:mb-10">
      <h2 className="font-heading text-3xl md:text-5xl">{title}</h2>
      <Link
        href={href}
        className="group inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline"
      >
        {linkLabel}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
      </Link>
    </div>
  );
}

export default async function HomePage() {
  const { favorites, sale, hero, looks, tiles, chapters, garden, settings } =
    await getHomeData();
  const favoriteIds = new Set(favorites.map((p) => p.id));
  const panels: HeroPanel[] = settings.heroImage
    ? [{ photo: settings.heroImage }]
    : hero.map(({ product, photo }) => ({
        photo,
        href: `/product/${product.slug}`,
        name: product.name,
        price: product.price,
      }));

  return (
    <>
      <BloomHero panels={panels} />

      {favorites.length > 0 && (
        <section className="container mx-auto px-4 py-16 md:px-6 md:py-24">
          <SectionHeading
            title="Our favorites"
            href="/shop"
            linkLabel="See everything"
          />
          <Reveal>
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
              {favorites.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </Reveal>
        </section>
      )}

      {looks.length >= 4 && <Lookbook looks={looks} />}

      {garden.length >= 6 && <Garden pieces={garden} />}

      {tiles.length > 0 && <CategoryIndex categories={tiles} />}

      {chapters.length > 1 && <ColorStory chapters={chapters} />}

      {sale.length > 0 && (
        <section className="bg-secondary">
          <div className="container mx-auto px-4 py-16 md:px-6 md:py-24">
            <SectionHeading title="On sale now" href="/shop?sale=1" linkLabel="See the sale" />
            <Reveal>
              <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
                {sale.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    morph={!favoriteIds.has(product.id)}
                  />
                ))}
              </div>
            </Reveal>
          </div>
        </section>
      )}

      <section className="border-t">
        <div className="container mx-auto grid gap-10 px-4 py-16 md:px-6 md:py-24 lg:grid-cols-2 lg:gap-20">
          <div>
            <h2 className="max-w-[16ch] font-heading text-3xl leading-tight text-balance md:text-5xl">
              Chosen with care, for you
            </h2>
            <p className="mt-5 max-w-prose leading-relaxed text-muted-foreground md:text-lg">
              Soft fabrics, graceful silhouettes and details that make you feel
              beautiful inside and out. {settings.storeName} is for women who
              want to feel feminine, confident and true to themselves.
            </p>
            <Link
              href="/about"
              className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4 hover:text-primary"
            >
              Read our story
            </Link>
          </div>
          <dl className="divide-y self-center border-y">
            {Object.values(DELIVERY_ZONES).map((zone) => (
              <div key={zone.label} className="flex justify-between gap-6 py-4">
                <dt>Delivery {zone.label.toLowerCase().replace("beirut", "Beirut")}</dt>
                <dd className="font-medium tabular-nums">${zone.fee.toFixed(2)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-6 py-4">
              <dt>Payment</dt>
              <dd className="font-medium">Cash on delivery</dd>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
}

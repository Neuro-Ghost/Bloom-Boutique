import type { CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { DELIVERY_ZONES } from "@/lib/delivery";
import { parseList, PLACEHOLDER_IMAGE } from "@/lib/product";
import { getSettings } from "@/lib/settings";
import { Price } from "@/components/shop/price";
import { ProductCard } from "@/components/shop/product-card";
import { Reveal } from "@/components/shop/reveal";
import { Tulip } from "@/components/shop/tulip";

export const revalidate = 30;

const photosOf = (product: { images: string }) =>
  parseList(product.images).filter((image) => image !== PLACEHOLDER_IMAGE);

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

  const spotlight = all.find(
    (p) =>
      !shown.has(p.id) && !p.soldOut && p.description && photosOf(p).length >= 3
  );
  if (spotlight) photosOf(spotlight).forEach((photo) => usedPhotos.add(photo));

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

  return { favorites, sale, hero, spotlight, tiles, settings };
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

// Each hero column starts at a different height and drifts at its own speed.
// The third photo only appears in the swipeable row on small screens.
const HERO_OFFSET = ["lg:self-end lg:mb-8", "lg:self-start lg:mt-8", "lg:hidden"];
const HERO_DRIFT = ["-5rem", "3rem", "0rem"];

export default async function HomePage() {
  const { favorites, sale, hero, spotlight, tiles, settings } =
    await getHomeData();
  const photo = settings.heroImage;
  const heroWall = !photo && hero.length === 3;

  return (
    <>
      <section className="relative isolate overflow-hidden bg-accent">
        {photo && (
          <>
            <Image
              src={photo}
              alt=""
              fill
              preload
              sizes="100vw"
              className="-z-10 object-cover object-[70%_center]"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/25 to-transparent md:bg-gradient-to-r" />
          </>
        )}
        {!photo && (
          <Tulip
            animate
            className={
              heroWall
                ? "absolute -bottom-72 left-[24%] -z-10 hidden h-[62rem] text-[#f0b496] [--petal:#f9d3bf] lg:block"
                : "absolute -right-24 -bottom-40 -z-10 h-[34rem] text-primary [--petal:#fbe0d1] sm:-right-10 md:right-[4%] md:-bottom-56 md:h-[58rem]"
            }
          />
        )}
        <div
          className={
            heroWall
              ? "lg:grid lg:h-[min(54rem,calc(100svh-6.5rem))] lg:min-h-[40rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]"
              : ""
          }
        >
          <div
            className={`container mx-auto flex flex-col justify-center px-4 md:px-6 ${
              heroWall
                ? "pt-10 pb-8 lg:mr-0 lg:max-w-none lg:py-12 lg:pl-[max(1.5rem,calc((100vw-80rem)/2+1.5rem))]"
                : "min-h-[78svh] py-12 md:min-h-[42rem]"
            } ${photo ? "text-white max-md:justify-end" : ""}`}
          >
            <h1 className="max-w-[11ch] font-heading text-[clamp(2.9rem,6.6vw,6.75rem)] leading-[1.02] tracking-[-0.02em]">
              Dress modestly, <em>bloom beautifully</em>
            </h1>
            <p className="mt-5 max-w-[24rem] text-base leading-relaxed md:text-lg">
              Feminine, graceful pieces chosen in Lebanon and delivered to your
              door.
            </p>
            <div className="mt-7">
              <Link
                href="/shop"
                className={buttonVariants({
                  size: "lg",
                  className: "h-13 rounded-full px-8 text-base",
                })}
              >
                Shop the collection
              </Link>
            </div>
          </div>

          {heroWall && (
            <div className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-10 lg:gap-4 lg:overflow-visible lg:py-0 lg:pr-6 lg:pl-0">
              {hero.map(({ product, photo: heroPhoto }, i) => (
                <Link
                  key={product.id}
                  href={`/product/${product.slug}`}
                  style={{ "--drift": HERO_DRIFT[i] } as CSSProperties}
                  className={`drift group relative aspect-[2/3] w-[64vw] max-w-72 shrink-0 snap-start lg:w-auto lg:max-w-none lg:flex-1 ${HERO_OFFSET[i]}`}
                >
                  <span
                    className="photo-open absolute inset-0 overflow-hidden rounded-2xl bg-secondary"
                    style={{ animationDelay: `${i * 130}ms` }}
                  >
                    <Image
                      src={heroPhoto}
                      alt={product.name}
                      fill
                      loading="eager"
                      fetchPriority={i === 0 ? "high" : "auto"}
                      sizes="(min-width: 1024px) 27vw, 64vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/70 to-transparent p-4 pt-16 text-white transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100">
                      <span className="leading-snug">{product.name}</span>
                      <span className="font-medium tabular-nums">
                        ${product.price.toFixed(2)}
                      </span>
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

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

      {tiles.length > 0 && (
        <section className="container mx-auto px-4 pb-16 md:px-6 md:pb-24">
          <h2 className="mb-8 font-heading text-3xl md:mb-10 md:text-5xl">
            Shop by category
          </h2>
          <Reveal>
            <div className="flex flex-wrap gap-3 md:gap-4">
              {tiles.map((category, i) => {
                const image = category.photo;
                return (
                  <Link
                    key={category.id}
                    href={`/shop?category=${category.slug}`}
                    className={`group relative isolate flex h-60 min-w-[calc(50%-0.375rem)] flex-1 items-end overflow-hidden rounded-xl p-4 md:h-[30rem] md:min-w-40 md:p-6 ${
                      image
                        ? "text-white"
                        : i % 2 === 0
                          ? "bg-secondary"
                          : "bg-accent"
                    }`}
                  >
                    {image ? (
                      <>
                        <Image
                          src={image}
                          alt=""
                          fill
                          sizes="(min-width: 768px) 20vw, 50vw"
                          className="-z-10 object-cover object-top transition-transform duration-700 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/65 to-transparent to-60%" />
                      </>
                    ) : (
                      <Tulip className="absolute -top-6 -right-10 -z-10 h-56 text-ring transition-transform duration-700 group-hover:-translate-y-2 md:-top-10 md:h-[24rem]" />
                    )}
                    <h3 className="font-heading text-2xl underline-offset-8 group-hover:underline md:text-4xl">
                      {category.name}
                    </h3>
                  </Link>
                );
              })}
            </div>
          </Reveal>
        </section>
      )}

      {spotlight && (
        <section className="bg-foreground text-background">
          <div className="container mx-auto grid items-center gap-8 px-4 py-14 md:px-6 md:py-24 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
            <Reveal>
              <Link
                href={`/product/${spotlight.slug}`}
                tabIndex={-1}
                aria-hidden="true"
                className="grid grid-cols-[2fr_1fr] gap-2 md:gap-4"
              >
                {photosOf(spotlight)
                  .slice(0, 3)
                  .map((image, i) => (
                    <span
                      key={image}
                      className={`relative overflow-hidden rounded-xl ${
                        i === 0 ? "row-span-2 aspect-[2/3]" : ""
                      }`}
                    >
                      <Image
                        src={image}
                        alt=""
                        fill
                        sizes={
                          i === 0
                            ? "(min-width: 1024px) 38vw, 66vw"
                            : "(min-width: 1024px) 19vw, 33vw"
                        }
                        className="object-cover"
                      />
                    </span>
                  ))}
              </Link>
            </Reveal>
            <div>
              <h2 className="font-heading text-4xl leading-tight text-balance md:text-6xl">
                {spotlight.name}
              </h2>
              <Price
                product={spotlight}
                className="mt-4 text-xl [&_s]:text-background/70"
              />
              <p className="mt-5 line-clamp-5 max-w-prose leading-relaxed text-background/85 md:text-lg">
                {spotlight.description}
              </p>
              <Link
                href={`/product/${spotlight.slug}`}
                className={buttonVariants({
                  size: "lg",
                  className:
                    "mt-8 rounded-full bg-accent px-8 text-base text-accent-foreground hover:bg-background",
                })}
              >
                See this piece
              </Link>
            </div>
          </div>
        </section>
      )}

      {sale.length > 0 && (
        <section className="bg-secondary">
          <div className="container mx-auto px-4 py-16 md:px-6 md:py-24">
            <SectionHeading title="On sale now" href="/shop?sale=1" linkLabel="See the sale" />
            <Reveal>
              <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
                {sale.map((product) => (
                  <ProductCard key={product.id} product={product} />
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

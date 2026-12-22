import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { DELIVERY_ZONES } from "@/lib/delivery";
import { firstImage, PLACEHOLDER_IMAGE } from "@/lib/product";
import { getSettings } from "@/lib/settings";
import { ProductCard } from "@/components/shop/product-card";
import { Reveal } from "@/components/shop/reveal";
import { Tulip } from "@/components/shop/tulip";

export const revalidate = 30;

async function getHomeData() {
  const [featured, sale, categories, settings] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      include: { category: true },
      take: 4,
      orderBy: [{ soldOut: "asc" }, { featured: "desc" }, { createdAt: "desc" }],
    }),
    prisma.product.findMany({
      where: { active: true, onSale: true, soldOut: false },
      include: { category: true },
      take: 4,
      orderBy: { createdAt: "desc" },
    }),
    prisma.category.findMany({
      where: { products: { some: { active: true } } },
      include: {
        products: {
          where: { active: true, images: { not: "[]" } },
          select: { images: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    }),
    getSettings(),
  ]);

  return { featured, sale, categories, settings };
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
  const { featured, sale, categories, settings } = await getHomeData();
  const photo = settings.heroImage;

  return (
    <>
      <section className="relative isolate overflow-hidden bg-accent">
        {photo ? (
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
        ) : (
          <Tulip
            animate
            className="absolute -right-24 -bottom-40 -z-10 h-[34rem] text-primary [--petal:#fbe0d1] sm:-right-10 md:right-[4%] md:-bottom-56 md:h-[58rem]"
          />
        )}
        <div
          className={`container mx-auto flex min-h-[78svh] flex-col px-4 py-12 md:min-h-[42rem] md:justify-center md:px-6 ${
            photo ? "justify-end text-white" : "justify-start"
          }`}
        >
          <h1 className="max-w-[11ch] font-heading text-[clamp(2.9rem,9vw,7rem)] leading-[1.02] tracking-[-0.02em]">
            Dress modestly, <em>bloom beautifully</em>
          </h1>
          <p className="mt-5 max-w-[24rem] text-base leading-relaxed md:text-lg">
            Feminine, graceful pieces chosen in Lebanon and delivered to your
            door.
          </p>
          <div className="mt-8">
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
      </section>

      {featured.length > 0 && (
        <section className="container mx-auto px-4 py-16 md:px-6 md:py-24">
          <SectionHeading
            title="Our favorites"
            href="/shop"
            linkLabel="See everything"
          />
          <Reveal>
            <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
              {featured.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </Reveal>
        </section>
      )}

      {categories.length > 0 && (
        <section className="container mx-auto px-4 pb-16 md:px-6 md:pb-24">
          <h2 className="mb-8 font-heading text-3xl md:mb-10 md:text-5xl">
            Shop by category
          </h2>
          <Reveal>
            <div className="flex flex-wrap gap-3 md:gap-4">
              {categories.map((category, i) => {
                const own = category.products[0];
                const image = category.image || (own && firstImage(own));
                const hasPhoto = image && image !== PLACEHOLDER_IMAGE;
                return (
                  <Link
                    key={category.id}
                    href={`/shop?category=${category.slug}`}
                    className={`group relative isolate flex h-60 min-w-[calc(50%-0.375rem)] flex-1 items-end overflow-hidden rounded-xl p-4 md:h-[28rem] md:min-w-56 md:p-6 ${
                      hasPhoto
                        ? "text-white"
                        : i % 2 === 0
                          ? "bg-secondary"
                          : "bg-accent"
                    }`}
                  >
                    {hasPhoto ? (
                      <>
                        <Image
                          src={image}
                          alt=""
                          fill
                          sizes="(min-width: 768px) 25vw, 50vw"
                          className="-z-10 object-cover transition-transform duration-700 group-hover:scale-105"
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

      {sale.length > 0 && (
        <section className="bg-secondary">
          <div className="container mx-auto px-4 py-16 md:px-6 md:py-24">
            <SectionHeading title="On sale now" href="/shop" linkLabel="Shop all" />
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

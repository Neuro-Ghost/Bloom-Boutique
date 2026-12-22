import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { DELIVERY_ZONES } from "@/lib/delivery";
import { prisma } from "@/lib/prisma";
import { parseList, PLACEHOLDER_IMAGE } from "@/lib/product";
import { getSettings } from "@/lib/settings";
import { Reveal } from "@/components/shop/reveal";
import { buttonVariants } from "@/components/ui/button";

export const revalidate = 30;

export const metadata: Metadata = {
  title: "About",
  description:
    "Bloom Boutique is a Lebanon-based modest fashion destination with elegant, feminine pieces for the modern woman who values grace and modesty.",
};

/** The last photo of one piece per category, so the page differs from the home page. */
async function getPhotos() {
  const products = await prisma.product.findMany({
    where: { active: true },
    orderBy: { createdAt: "asc" },
    select: { name: true, images: true, categoryId: true },
  });
  const seen = new Set<string | null>();
  return products
    .flatMap((product) => {
      const src = parseList(product.images).at(-1);
      if (!src || src === PLACEHOLDER_IMAGE || seen.has(product.categoryId)) {
        return [];
      }
      seen.add(product.categoryId);
      return [{ src, name: product.name }];
    })
    .slice(0, 3);
}

export default async function AboutPage() {
  const [settings, photos] = await Promise.all([getSettings(), getPhotos()]);

  const facts = [
    {
      title: "Delivery across Lebanon",
      text: Object.values(DELIVERY_ZONES)
        .map((zone) => `${zone.label} for $${zone.fee}.`)
        .join(" "),
    },
    {
      title: "Cash on arrival",
      text: "Order online without a card and pay when your order reaches you.",
    },
    {
      title: "Help with sizing",
      text: "All sales are final, so message us before you order and we will help you choose.",
    },
  ];

  return (
    <>
      <section className="container mx-auto px-4 pt-12 md:px-6 md:pt-20">
        <h1 className="max-w-[16ch] font-heading text-5xl leading-[1.05] tracking-[-0.02em] text-balance md:text-7xl">
          Made to feel feminine, confident and <em>true to you</em>
        </h1>
        <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-muted-foreground md:text-xl">
          {settings.storeName} is a Lebanon-based home for modest fashion. Every
          piece is chosen with care: soft fabrics, graceful silhouettes, and
          details that make you feel beautiful inside and out.
        </p>
      </section>

      {photos.length === 3 && (
        <Reveal>
          <div className="container mx-auto mt-12 grid grid-cols-2 gap-3 px-4 md:mt-16 md:grid-cols-[1.4fr_1fr_1fr] md:items-end md:gap-5 md:px-6">
            {photos.map((photo, i) => (
              <div
                key={photo.src}
                className={`relative aspect-[2/3] overflow-hidden rounded-2xl bg-secondary ${
                  i === 0 ? "max-md:col-span-2 max-md:aspect-[4/5]" : ""
                }`}
              >
                <Image
                  src={photo.src}
                  alt={photo.name}
                  fill
                  sizes={
                    i === 0
                      ? "(min-width: 768px) 40vw, 100vw"
                      : "(min-width: 768px) 28vw, 50vw"
                  }
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </Reveal>
      )}

      <section className="container mx-auto px-4 py-16 md:px-6 md:py-24">
        <dl className="grid gap-8 md:grid-cols-3 md:gap-12">
          {facts.map((fact) => (
            <div key={fact.title}>
              <dt className="font-heading text-2xl md:text-3xl">{fact.title}</dt>
              <dd className="mt-3 max-w-prose leading-relaxed text-muted-foreground">
                {fact.text}
              </dd>
            </div>
          ))}
        </dl>
        <Link
          href="/shop"
          className={buttonVariants({
            size: "lg",
            className: "mt-12 rounded-full px-8 text-base",
          })}
        >
          Shop the collection
        </Link>
      </section>
    </>
  );
}

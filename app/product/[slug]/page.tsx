import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { matchColorPhotos } from "@/lib/color-photos";
import { messageChannel } from "@/lib/contact";
import { getSettings } from "@/lib/settings";
import { ProductDetail } from "@/components/shop/product-detail";

export const revalidate = 30;

/** Built ahead of time, so a tapped product is already there. */
export async function generateStaticParams() {
  return prisma.product.findMany({
    where: { active: true },
    select: { slug: true },
  });
}

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await prisma.product.findUnique({ where: { slug } });
  if (!product) return {};
  const description =
    product.description?.slice(0, 160) ||
    `Discover ${product.name} at Bloom Boutique. Modest, feminine fashion delivered across Lebanon.`;
  const images = JSON.parse(product.images || "[]") as string[];
  return {
    title: product.name,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      title: product.name,
      description,
      images: images.length ? [{ url: images[0] }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;

  const product = await prisma.product.findUnique({
    where: { slug },
    include: { category: true },
  });

  if (!product || !product.active) {
    notFound();
  }

  const [others, settings, colorImages] = await Promise.all([
    prisma.product.findMany({
      where: { active: true, soldOut: false, id: { not: product.id } },
      include: { category: true },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    }),
    getSettings(),
    matchColorPhotos(product),
  ]);
  // Same category first, topped up with other pieces so the row is full.
  const inCategory = (p: (typeof others)[number]) =>
    p.categoryId !== null && p.categoryId === product.categoryId;
  const relatedProducts = [
    ...others.filter(inCategory),
    ...others.filter((p) => !inCategory(p)),
  ].slice(0, 4);

  return (
    <ProductDetail
      product={{ ...product, colorImages }}
      relatedProducts={relatedProducts}
      channel={messageChannel(settings)}
    />
  );
}

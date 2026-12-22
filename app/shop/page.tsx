import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { ShopContent } from "@/components/shop/shop-content";

// Rendered per request because the filters live in the address. This way the
// products are in the page itself, before any script has loaded.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Shop All",
  description:
    "Browse modest skirts, shirts, pants, jackets, and sets at Bloom Boutique. Curated feminine fashion, delivered across Lebanon.",
  alternates: { canonical: "/shop" },
};

async function getShopData() {
  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      include: { category: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  return { products, categories };
}

export default async function ShopPage() {
  const { products, categories } = await getShopData();

  return (
    <section className="container mx-auto px-4 py-10 md:px-6 md:py-16">
      <Suspense fallback={null}>
        <ShopContent products={products} categories={categories} />
      </Suspense>
    </section>
  );
}

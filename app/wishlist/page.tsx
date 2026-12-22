import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { WishlistGrid } from "@/components/shop/wishlist-grid";

export const revalidate = 30;

export const metadata: Metadata = {
  title: "Saved pieces",
  robots: { index: false },
};

export default async function WishlistPage() {
  const products = await prisma.product.findMany({
    where: { active: true },
    include: { category: true },
  });

  return (
    <div className="container mx-auto px-4 py-10 md:px-6 md:py-16">
      <h1 className="mb-8 font-heading text-4xl md:mb-12 md:text-6xl">
        Saved pieces
      </h1>
      <WishlistGrid products={products} />
    </div>
  );
}

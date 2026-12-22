import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { photosOf, toPieces } from "@/lib/garden";
import { parseList } from "@/lib/product";
import { SwipeDeck, type SwipePiece } from "@/components/shop/swipe-deck";

export const revalidate = 30;

export const metadata: Metadata = {
  title: "Swipe to your style",
  description:
    "Swipe through the collection, save what you love and take home a bouquet of pieces.",
};

/** Deals the categories out in turn, so similar pieces are not in a row. */
function deal(pieces: SwipePiece[]): SwipePiece[] {
  const piles = Object.values(Object.groupBy(pieces, (p) => p.category)).map(
    (pile) => pile ?? []
  );
  const longest = Math.max(0, ...piles.map((pile) => pile.length));
  return Array.from({ length: longest }, (_, i) =>
    piles.flatMap((pile) => pile[i] ?? [])
  ).flat();
}

export default async function SwipePage() {
  const products = await prisma.product.findMany({
    where: { active: true },
    include: { category: true },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const pieces = toPieces(products).map((piece): SwipePiece => {
    const product = byId.get(piece.id)!;
    const photos = photosOf(product);
    // With several colors, lead with the one that would go in the bag.
    const ordered =
      parseList(product.colors).length > 1
        ? [piece.photo, ...photos.filter((photo) => photo !== piece.photo)]
        : photos;
    return {
      ...piece,
      photos: (ordered.length > 0 ? ordered : [piece.photo]).slice(0, 4),
    };
  });

  return <SwipeDeck pieces={deal(pieces)} />;
}

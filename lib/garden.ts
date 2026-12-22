import type { Product } from "@prisma/client";
import type { GardenPiece } from "@/components/shop/garden";
import { parseColorHexes, parseDualHexes } from "@/lib/colors";
import { parseList, PLACEHOLDER_IMAGE } from "@/lib/product";
import { firstAvailableVariant } from "@/lib/stock";

export const photosOf = (product: { images: string }) =>
  parseList(product.images).filter((image) => image !== PLACEHOLDER_IMAGE);

/** One flower per orderable product, in the color that would go in the bag. */
export function toPieces(
  products: (Product & { category: { name: string } | null })[]
): GardenPiece[] {
  return products
    .filter((p) => !p.soldOut)
    .flatMap((p) => {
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
            : (["#f6c3a8", "#fbe0d1"] as [string, string]),
          size: size || undefined,
          color: color || undefined,
        },
      ];
    });
}

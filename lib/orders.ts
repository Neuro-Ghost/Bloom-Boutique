import { prisma } from "./prisma";
import { variantAvailable } from "./stock";
import { parseList } from "./product";

export interface RequestedItem {
  productId: string;
  /** Price the shopper was shown. Only ever compared, never charged. */
  price: number;
  quantity: number;
  size?: string;
  color?: string;
}

export interface PricedItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  size?: string;
  color?: string;
}

/** A problem the shopper can fix, reported with a 409. */
export class OrderError extends Error {
  constructor(
    message: string,
    readonly prices?: Record<string, number>
  ) {
    super(message);
  }
}

export const roundMoney = (n: number) => Math.round(n * 100) / 100;

/** Rebuilds the order lines from the database so the browser cannot set names, prices or variants. */
export async function priceItems(requested: RequestedItem[]): Promise<PricedItem[]> {
  const products = await prisma.product.findMany({
    where: { id: { in: [...new Set(requested.map((i) => i.productId))] } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const changedPrices: Record<string, number> = {};

  const items = requested.map((item) => {
    const product = byId.get(item.productId);
    if (!product || !product.active) {
      throw new OrderError(
        "An item in your bag is no longer available. Please remove it and try again."
      );
    }
    if (product.soldOut) throw new OrderError(`${product.name} is sold out.`);

    const sizes = parseList(product.sizes);
    const colors = parseList(product.colors);
    const size = sizes.length > 0 ? item.size : undefined;
    const color = colors.length > 0 ? item.color : undefined;
    if (
      (sizes.length > 0 && (!size || !sizes.includes(size))) ||
      (colors.length > 0 && (!color || !colors.includes(color)))
    ) {
      throw new OrderError(
        `Please choose the size and color of ${product.name} again.`
      );
    }
    if (!variantAvailable(product, size, color)) {
      const label = [color, size].filter(Boolean).join(" / ");
      throw new OrderError(`${product.name} (${label}) is sold out.`);
    }

    if (Math.abs(product.price - item.price) >= 0.005) {
      changedPrices[product.id] = product.price;
    }

    return {
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity: item.quantity,
      size,
      color,
    };
  });

  if (Object.keys(changedPrices).length > 0) {
    throw new OrderError(
      "Some prices changed since you added these items. We updated your bag, please check the new total.",
      changedPrices
    );
  }

  return items;
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * Takes the ordered quantities out of stock. The check and the decrement are one
 * statement, so two shoppers cannot both buy the last piece.
 *
 * A product with stock 0 that is not marked sold out has never had its stock counted
 * (0 is the default), so it stays orderable. Selling the last counted piece marks the
 * product sold out.
 */
export async function takeStock(tx: Tx, items: PricedItem[]) {
  const wanted = new Map<string, { name: string; quantity: number }>();
  for (const item of items) {
    const quantity = (wanted.get(item.productId)?.quantity ?? 0) + item.quantity;
    wanted.set(item.productId, { name: item.name, quantity });
  }

  // Always lock rows in the same order so concurrent orders cannot deadlock.
  for (const id of [...wanted.keys()].sort()) {
    const { name, quantity } = wanted.get(id)!;
    const taken = await tx.product.updateMany({
      where: { id, active: true, soldOut: false, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });

    if (taken.count === 1) {
      await tx.product.updateMany({
        where: { id, stock: 0 },
        data: { soldOut: true },
      });
      continue;
    }

    const product = await tx.product.findUnique({
      where: { id },
      select: { stock: true, soldOut: true, active: true },
    });
    if (!product || !product.active || product.soldOut) {
      throw new OrderError(`${name} is sold out.`);
    }
    if (product.stock > 0) {
      throw new OrderError(
        `Only ${product.stock} of ${name} left. Please lower the quantity.`
      );
    }
  }
}

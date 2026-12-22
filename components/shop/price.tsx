import { Product } from "@prisma/client";

export function Price({
  product,
  className = "",
}: {
  product: Pick<Product, "price" | "comparePrice" | "onSale">;
  className?: string;
}) {
  const was =
    product.onSale && product.comparePrice && product.comparePrice > product.price
      ? product.comparePrice
      : null;

  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 tabular-nums ${className}`}>
      <span className="font-medium">${product.price.toFixed(2)}</span>
      {was && (
        <s className="text-[0.85em] text-muted-foreground">
          <span className="sr-only">Was </span>${was.toFixed(2)}
        </s>
      )}
    </p>
  );
}

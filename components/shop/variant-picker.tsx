"use client";

import { useState } from "react";
import { Product } from "@prisma/client";
import { parseColorHexes, resolveSwatchStyle } from "@/lib/colors";
import { parseList } from "@/lib/product";
import {
  colorAvailable,
  firstAvailableVariant,
  variantAvailable,
} from "@/lib/stock";

export function useVariant(product: Product) {
  const sizes = parseList(product.sizes);
  const colors = parseList(product.colors);
  const [selected, setSelected] = useState(() =>
    firstAvailableVariant(product, sizes, colors)
  );

  const size = selected.size || undefined;
  const color = selected.color || undefined;

  const setColor = (next: string) =>
    setSelected((prev) => {
      if (variantAvailable(product, prev.size || undefined, next)) {
        return { ...prev, color: next };
      }
      const nextSize = sizes.find((s) => variantAvailable(product, s, next));
      return { size: nextSize ?? prev.size, color: next };
    });

  return {
    sizes,
    colors,
    size,
    color,
    setSize: (next: string) => setSelected((prev) => ({ ...prev, size: next })),
    setColor,
    soldOut: product.soldOut || !variantAvailable(product, size, color),
  };
}

export function VariantPicker({
  product,
  variant,
}: {
  product: Product;
  variant: ReturnType<typeof useVariant>;
}) {
  const { sizes, colors, size, color, setSize, setColor } = variant;
  const hexes = parseColorHexes(product.colorHexes);

  return (
    <div className="space-y-6">
      {colors.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm">
            Color: <span className="font-medium">{color}</span>
          </legend>
          <div className="flex flex-wrap gap-1">
            {colors.map((c) => {
              const available = colorAvailable(product, c, sizes);
              return (
                <button
                  key={c}
                  type="button"
                  title={available ? c : `${c}, sold out`}
                  aria-label={available ? c : `${c}, sold out`}
                  aria-pressed={color === c}
                  disabled={!available}
                  onClick={() => setColor(c)}
                  className={`flex size-11 items-center justify-center rounded-full border-2 transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                    color === c
                      ? "border-primary"
                      : "border-transparent hover:border-border"
                  }`}
                >
                  <span
                    className="size-8 rounded-full border border-black/15"
                    style={resolveSwatchStyle(c, hexes)}
                  />
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {sizes.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-sm">
            Size: <span className="font-medium">{size}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const available = variantAvailable(product, s, color);
              return (
                <button
                  key={s}
                  type="button"
                  aria-label={available ? s : `${s}, sold out`}
                  aria-pressed={size === s}
                  disabled={!available}
                  onClick={() => setSize(s)}
                  className={`min-h-11 min-w-14 rounded-full border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:text-muted-foreground disabled:line-through disabled:opacity-60 ${
                    size === s
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-card enabled:hover:border-primary"
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}

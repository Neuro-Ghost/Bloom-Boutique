"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Product } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { firstImage, parseList } from "@/lib/product";
import { useCart } from "./cart-provider";
import { Price } from "./price";
import { useVariant, VariantPicker } from "./variant-picker";

export function QuickAdd({ product }: { product: Product }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <button
            type="button"
            aria-label={`Quick add ${product.name}`}
            className="absolute right-2 bottom-2 flex size-11 items-center justify-center rounded-full bg-background text-primary shadow-md transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <Plus className="size-5" />
          </button>
        }
      />
      <DialogContent className="rounded-2xl p-5 sm:max-w-md">
        <QuickAddForm product={product} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function QuickAddForm({
  product,
  onDone,
}: {
  product: Product;
  onDone: () => void;
}) {
  const { addItem, setOpen } = useCart();
  const variant = useVariant(product);
  const colorImages = JSON.parse(product.colorImages || "{}") as Record<string, string>;
  const image =
    (variant.color && colorImages[variant.color]) || firstImage(product);

  const add = () => {
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image,
      quantity: 1,
      size: variant.size,
      color: variant.color,
    });
    onDone();
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-4 pr-10">
        <div className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-lg bg-secondary">
          <Image src={image} alt="" fill sizes="96px" className="object-cover" />
        </div>
        <div>
          <DialogTitle className="font-heading text-xl leading-snug">
            {product.name}
          </DialogTitle>
          <Price product={product} className="mt-1 text-base" />
          <Link
            href={`/product/${product.slug}`}
            className="mt-2 inline-flex min-h-11 items-center underline underline-offset-4 hover:text-primary"
          >
            {parseList(product.images).length > 1 ? "See all photos" : "Full details"}
          </Link>
        </div>
      </div>
      <VariantPicker product={product} variant={variant} />
      <Button
        size="lg"
        className="w-full rounded-full"
        disabled={variant.soldOut}
        onClick={add}
      >
        {variant.soldOut ? "Sold out" : "Add to bag"}
      </Button>
    </div>
  );
}

"use client";

import Link from "next/link";
import Image from "next/image";
import { Minus, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useCart } from "./cart-provider";
import { Tulip } from "./tulip";

export function CartDrawer() {
  const { items, subtotal, isOpen, setOpen, updateQuantity, removeItem } =
    useCart();
  const close = () => setOpen(false);

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent
        side="right"
        className="gap-0 bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <div className="flex h-17 shrink-0 items-center border-b px-5">
          <SheetTitle className="text-xl">Your bag</SheetTitle>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <Tulip className="h-32 text-ring" />
            <p className="text-base">Nothing in your bag yet.</p>
            <Link
              href="/shop"
              onClick={close}
              className={buttonVariants({ className: "rounded-full px-6" })}
            >
              Shop the collection
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y overflow-y-auto px-5">
              {items.map((item) => {
                const step = (by: number) =>
                  updateQuantity(
                    item.productId,
                    item.quantity + by,
                    item.size,
                    item.color
                  );
                return (
                  <li
                    key={`${item.productId}|${item.size}|${item.color}`}
                    className="flex gap-4 py-5"
                  >
                    <div className="relative aspect-[3/4] w-22 shrink-0 self-start overflow-hidden rounded-lg bg-secondary">
                      <Image
                        src={item.image}
                        alt=""
                        fill
                        sizes="88px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex justify-between gap-3">
                        <p className="font-heading text-base leading-snug">
                          {item.slug ? (
                            <Link href={`/product/${item.slug}`} onClick={close}>
                              {item.name}
                            </Link>
                          ) : (
                            item.name
                          )}
                        </p>
                        <p className="font-medium tabular-nums">
                          ${(item.price * item.quantity).toFixed(2)}
                        </p>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        {[item.color, item.size].filter(Boolean).join(", ")}
                      </p>
                      <div className="mt-auto flex items-center justify-between pt-3">
                        <div className="flex items-center rounded-full border border-input">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.name}`}
                            onClick={() => step(-1)}
                            className="flex size-10 items-center justify-center"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-6 text-center tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.name}`}
                            onClick={() => step(1)}
                            className="flex size-10 items-center justify-center"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove ${item.name}`}
                          className="-mr-3 text-muted-foreground"
                          onClick={() =>
                            removeItem(item.productId, item.size, item.color)
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="border-t px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="flex items-baseline justify-between text-base">
                <span>Subtotal</span>
                <span className="text-lg font-medium tabular-nums">
                  ${subtotal.toFixed(2)}
                </span>
              </div>
              <p className="mt-1 text-muted-foreground">
                Delivery is added at checkout. Pay cash when it arrives.
              </p>
              <Link
                href="/checkout"
                onClick={close}
                className={buttonVariants({
                  size: "lg",
                  className: "mt-4 w-full rounded-full",
                })}
              >
                Checkout
              </Link>
              <Link
                href="/cart"
                onClick={close}
                className="mt-1 flex min-h-11 items-center justify-center underline underline-offset-4"
              >
                View bag and edit
              </Link>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

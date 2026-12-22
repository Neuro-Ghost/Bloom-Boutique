"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Heart, ShoppingBag, Menu, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { MessageChannel } from "@/lib/contact";
import { DELIVERY_ZONES } from "@/lib/delivery";
import { hasTabBar } from "@/lib/tab-bar";
import { useCart } from "./cart-provider";
import { ChannelIcon } from "./message-button";
import { Tulip } from "./tulip";
import { useWishlist } from "./wishlist";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/swipe", label: "Swipe" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

const LOWEST_FEE = Math.min(...Object.values(DELIVERY_ZONES).map((z) => z.fee));

function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className="flex min-h-11 items-center gap-1.5 whitespace-nowrap"
    >
      <Image src="/logo.png" alt="" width={40} height={40} loading="eager" />
      <span className="font-heading text-lg font-medium sm:text-xl">
        Bloom Boutique
      </span>
    </Link>
  );
}

export function Navbar({ channel }: { channel: MessageChannel | null }) {
  const { totalItems, setOpen } = useCart();
  const saved = useWishlist().length;
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  // On phones the tab bar already has these.
  const inTabBar = hasTabBar(pathname) ? "max-lg:hidden" : "";

  return (
    <>
      <p
        className={`bg-primary px-4 py-2 text-center text-xs text-primary-foreground sm:text-sm ${
          pathname === "/swipe" ? "max-lg:hidden" : ""
        }`}
      >
        Delivery across Lebanon from ${LOWEST_FEE}. Pay cash on arrival.
      </p>
      <header className="site-header sticky top-0 z-50 w-full border-b bg-background">
        <div className="container mx-auto flex h-17 items-center px-2 md:px-6 lg:gap-12">
          <div className="lg:hidden">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger
                render={
                  <Button variant="ghost" size="icon" aria-label="Open menu">
                    <Menu className="size-5" />
                  </Button>
                }
              />
              <SheetContent
                side="left"
                className="overflow-hidden bg-secondary data-[side=left]:w-full data-[side=left]:sm:max-w-sm"
              >
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <Tulip className="pointer-events-none absolute -right-16 -bottom-24 h-[55%] text-ring opacity-35 [--petal:transparent]" />
                <div className="relative px-6 pt-4">
                  <Logo onClick={() => setMenuOpen(false)} />
                  <nav className="mt-10 flex flex-col">
                    {NAV_LINKS.map((link, i) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={link.href === pathname ? "page" : undefined}
                        style={{ animationDelay: `${80 + i * 50}ms` }}
                        className="drawer-item py-3 font-heading text-4xl aria-[current]:text-primary aria-[current]:italic"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </nav>
                  <Link
                    href="/shop?q="
                    onClick={() => setMenuOpen(false)}
                    className="mt-6 inline-flex min-h-11 items-center gap-2 text-base underline-offset-4 hover:underline"
                  >
                    <Search className="size-4" />
                    Search the shop
                  </Link>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <Logo />

          <nav className="hidden items-center gap-8 lg:flex">
            {NAV_LINKS.slice(1).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                prefetch={link.href === "/shop" ? true : undefined}
                aria-current={link.href === pathname ? "page" : undefined}
                className="flex min-h-11 items-center underline-offset-8 hover:underline aria-[current]:underline aria-[current]:decoration-2"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center">
            <Link
              href="/shop?q="
              aria-label="Search products"
              className={buttonVariants({
                variant: "ghost",
                size: "icon",
                className: inTabBar ? "" : "max-sm:hidden",
              })}
            >
              <Search className="size-5" />
            </Link>
            {channel && inTabBar && (
              <a
                href={channel.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Message us on ${channel.label}`}
                className={buttonVariants({
                  variant: "ghost",
                  size: "icon",
                  className: "lg:hidden",
                })}
              >
                <ChannelIcon channel={channel} />
              </a>
            )}
            <Link
              href="/wishlist"
              aria-label={`Saved pieces, ${saved}`}
              className={buttonVariants({
                variant: "ghost",
                size: "icon",
                className: inTabBar,
              })}
            >
              <Heart className={`size-5 ${saved > 0 ? "fill-accent" : ""}`} />
            </Link>
            <Button
              data-bag
              variant="ghost"
              size="icon"
              aria-label={`Open bag, ${totalItems} ${totalItems === 1 ? "item" : "items"}`}
              onClick={() => setOpen(true)}
              className={`relative ${inTabBar}`}
            >
              <ShoppingBag className="size-5" />
              {totalItems > 0 && (
                <span
                  key={totalItems}
                  className="badge-pop absolute top-0.5 right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-medium text-primary-foreground tabular-nums"
                >
                  {totalItems}
                </span>
              )}
            </Button>
          </div>
        </div>
      </header>
    </>
  );
}

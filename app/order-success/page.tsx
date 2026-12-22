import type { Metadata } from "next";
import Link from "next/link";
import { messageChannel, withText } from "@/lib/contact";
import { getSettings } from "@/lib/settings";
import { buttonVariants } from "@/components/ui/button";
import { PetalRain } from "@/components/shop/petal-rain";
import { Tulip } from "@/components/shop/tulip";

export const metadata: Metadata = {
  title: "Order placed",
  robots: { index: false },
};

interface OrderSuccessPageProps {
  searchParams: Promise<{ id?: string }>;
}

export default async function OrderSuccessPage({
  searchParams,
}: OrderSuccessPageProps) {
  const [{ id }, settings] = await Promise.all([searchParams, getSettings()]);
  const channel = messageChannel(settings);

  return (
    <section className="relative isolate overflow-hidden bg-accent">
      <Tulip
        animate
        className="absolute -right-24 -bottom-48 -z-10 h-[34rem] text-primary [--petal:#fbe0d1] md:right-[6%] md:h-[50rem]"
      />
      <PetalRain />
      <div className="relative container mx-auto flex min-h-[82svh] flex-col items-start px-4 py-14 md:justify-center md:px-6">
        <h1 className="max-w-[12ch] font-heading text-5xl leading-[1.05] md:text-7xl">
          Thank you, your order is in
        </h1>
        <p className="mt-5 max-w-sm leading-relaxed md:text-lg">
          We will contact you soon to confirm it. Pay cash when it arrives.
        </p>
        {id && (
          <p className="mt-4 max-w-sm text-sm">
            Order number{" "}
            <span className="font-medium overflow-wrap-anywhere">{id}</span>
          </p>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/shop"
            className={buttonVariants({
              size: "lg",
              className: "rounded-full px-7 text-base",
            })}
          >
            Keep browsing
          </Link>
          {channel && (
            <a
              href={withText(
                channel,
                id ? `Hello, I have a question about order ${id}.` : "Hello!"
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "rounded-full bg-background px-7 text-base",
              })}
            >
              Message us on {channel.label}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

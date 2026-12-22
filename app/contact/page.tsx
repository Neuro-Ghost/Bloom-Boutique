import type { Metadata } from "next";
import { instagramName, messageChannel } from "@/lib/contact";
import { getSettings } from "@/lib/settings";
import { buttonVariants } from "@/components/ui/button";
import { Tulip } from "@/components/shop/tulip";

export const revalidate = 30;

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Get in touch with Bloom Boutique for orders, sizing, and delivery questions.",
};

const linkClass =
  "inline-flex min-h-11 items-center text-lg underline-offset-4 overflow-wrap-anywhere hover:underline";

export default async function ContactPage() {
  const settings = await getSettings();
  const channel = messageChannel(settings);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-accent">
        <Tulip
          animate
          className="absolute -right-28 -bottom-60 -z-10 h-[34rem] text-primary [--petal:#fbe0d1] md:right-[8%] md:-bottom-72 md:h-[54rem]"
        />
        <div className="container mx-auto flex min-h-[64svh] flex-col items-start justify-center px-4 pt-12 pb-56 md:px-6 md:py-20">
          <h1 className="max-w-[12ch] font-heading text-5xl leading-[1.05] tracking-[-0.02em] md:text-7xl">
            Ask us anything
          </h1>
          <p className="mt-5 max-w-[26rem] text-lg leading-relaxed">
            Sizing, orders, delivery: send a message and we usually reply within
            a day.
          </p>
          {channel && (
            <a
              href={channel.href}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                size: "lg",
                className: "mt-8 h-13 rounded-full px-8 text-base",
              })}
            >
              Message us on {channel.label}
            </a>
          )}
        </div>
      </section>

      <dl className="container mx-auto grid gap-8 px-4 py-14 sm:grid-cols-3 md:px-6 md:py-20">
        {settings.instagramUrl && (
          <div>
            <dt className="font-heading text-2xl">Instagram</dt>
            <dd>
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                @{instagramName(settings.instagramUrl)}
              </a>
            </dd>
          </div>
        )}
        {settings.contactEmail && (
          <div>
            <dt className="font-heading text-2xl">Email</dt>
            <dd>
              <a href={`mailto:${settings.contactEmail}`} className={linkClass}>
                {settings.contactEmail}
              </a>
            </dd>
          </div>
        )}
        <div>
          <dt className="font-heading text-2xl">Based in {settings.address}</dt>
          <dd className="flex min-h-11 items-center text-lg">
            Delivering across the country
          </dd>
        </div>
      </dl>
    </>
  );
}

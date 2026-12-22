import Link from "next/link";
import { SiteSettings } from "@/lib/settings";
import { whatsappDigits } from "@/lib/contact";
import { Tulip } from "./tulip";

const LINKS = [
  { href: "/shop", label: "Shop all" },
  { href: "/wishlist", label: "Saved pieces" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/terms", label: "Terms of service" },
];

const linkClass =
  "inline-flex min-h-11 items-center underline-offset-4 overflow-wrap-anywhere hover:underline";

export function Footer({ settings }: { settings: SiteSettings }) {
  return (
    <footer className="relative overflow-hidden bg-foreground text-background">
      <Tulip className="pointer-events-none absolute -right-20 -bottom-40 h-[36rem] text-background opacity-10 [--petal:transparent]" />
      <div className="relative container mx-auto px-4 pt-16 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6 lg:pb-10">
        <p className="max-w-xl font-heading text-3xl leading-tight text-balance md:text-5xl">
          {settings.storeTagline}
        </p>
        <div className="mt-12 grid max-w-2xl gap-x-12 gap-y-6 sm:grid-cols-2">
          <nav aria-label="Footer" className="flex flex-col items-start">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass}>
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex flex-col items-start">
            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                Instagram @{settings.instagramUrl.replace(/\/$/, "").split("/").pop()}
              </a>
            )}
            {whatsappDigits(settings.whatsappNumber) && (
              <a
                href={`https://wa.me/${whatsappDigits(settings.whatsappNumber)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                WhatsApp {settings.whatsappNumber}
              </a>
            )}
            {settings.contactEmail && (
              <a href={`mailto:${settings.contactEmail}`} className={linkClass}>
                {settings.contactEmail}
              </a>
            )}
            {settings.address && (
              <p className="flex min-h-11 items-center">{settings.address}</p>
            )}
          </div>
        </div>
        <p
          aria-hidden="true"
          className="footer-word mt-10 -ml-[0.04em] font-heading text-[clamp(6rem,30vw,29rem)] leading-[0.95] tracking-[-0.04em] text-accent select-none"
        >
          Bloom
        </p>
        <p className="mt-6 text-sm text-background/70">
          &copy; {new Date().getFullYear()} {settings.storeName}
        </p>
      </div>
    </footer>
  );
}

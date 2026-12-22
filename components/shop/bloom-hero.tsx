import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { PETAL_BOX, PETALS, STEMS } from "./tulip";

export interface HeroPanel {
  photo: string;
  href?: string;
  name?: string;
  price?: number;
}

/**
 * The opening. Photos sit behind a peach sheet with a petal cut out of it, and
 * scrolling grows the petal until the photos fill the screen. Browsers without
 * scroll-driven animation, and reduced motion, get the still first frame.
 */
export function BloomHero({ panels }: { panels: HeroPanel[] }) {
  return (
    <section className="bloom relative bg-accent">
      <div className="sticky top-17 h-[calc(100svh-4.25rem)] min-h-[36rem] overflow-clip">
        <div className="bloom-wall absolute inset-0 flex bg-[#fbe0d1]">
          {panels.map((panel, i) => {
            const last = i === panels.length - 1;
            const content = (
              <>
                <Image
                  src={panel.photo}
                  alt={panel.name ?? ""}
                  fill
                  // The others are hidden on phones, where lazy skips them.
                  loading={last ? "eager" : "lazy"}
                  fetchPriority={last ? "high" : "auto"}
                  sizes={
                    panels.length > 1
                      ? "(min-width: 1024px) 58vw, 100vw"
                      : "100vw"
                  }
                  className="object-cover object-top"
                />
                {panel.name && (
                  <span className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-black/70 to-transparent p-5 pt-28 text-white md:p-8 md:pt-32">
                    <span className="font-heading text-2xl leading-tight md:text-3xl">
                      {panel.name}
                    </span>
                    {panel.price !== undefined && (
                      <span className="font-medium tabular-nums">
                        ${panel.price.toFixed(2)}
                      </span>
                    )}
                  </span>
                )}
              </>
            );
            // Small screens have room for one photo, the one in the petal.
            const className = `relative h-full flex-1 ${last ? "" : "hidden lg:block"}`;
            return panel.href ? (
              <Link key={panel.photo} href={panel.href} className={className}>
                {content}
              </Link>
            ) : (
              <div key={panel.photo} className={className}>
                {content}
              </div>
            );
          })}
        </div>

        <svg
          viewBox={PETAL_BOX}
          aria-hidden="true"
          className="bloom-petal tulip-draw pointer-events-none absolute overflow-visible"
          fill="none"
        >
          <path
            d={`M-6000 -6000H7000V7000H-6000Z ${PETALS[1]}`}
            fill="var(--accent)"
            fillRule="evenodd"
          />
          <path d={PETALS[0]} fill="#fbe0d1" className="tulip-petals" />
          <g stroke="#eeae8e" strokeWidth="15" strokeMiterlimit="8">
            {[...STEMS, ...PETALS].map((d) => (
              <path key={d} d={d} pathLength={1} className="tulip-line" />
            ))}
          </g>
        </svg>

        <div className="bloom-words pointer-events-none relative container mx-auto flex h-full flex-col px-4 pt-8 md:px-6 lg:justify-center lg:pt-0">
          <h1 className="font-heading text-[min(16.5vw,8svh)] leading-[0.98] tracking-[-0.025em] lg:text-[clamp(3rem,min(8.6vw,13.5svh),9.5rem)]">
            Dress
            <br /> modestly,
            <br /> <em>bloom</em>
            <br /> <em>beautifully</em>
          </h1>
          <p className="mt-4 max-w-[24rem] leading-relaxed md:text-lg lg:mt-6">
            Feminine, graceful pieces chosen in Lebanon and delivered to your
            door.
          </p>
          <div className="mt-5 lg:mt-8">
            <Link
              href="/shop"
              className={buttonVariants({
                size: "lg",
                className:
                  "pointer-events-auto h-13 rounded-full px-8 text-base",
              })}
            >
              Shop the collection
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

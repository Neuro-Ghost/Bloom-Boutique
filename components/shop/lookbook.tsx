"use client";

import { useRef, type FocusEvent } from "react";
import Image from "next/image";
import Link from "next/link";

export interface Look {
  slug: string;
  name: string;
  price: number;
  photo: string;
}

const FRAMES = [
  { place: "lg:self-start", photo: "lg:h-[62svh]" },
  { place: "lg:self-end", photo: "lg:h-[46svh]" },
  { place: "lg:self-center", photo: "lg:h-[68svh]" },
  { place: "lg:self-start", photo: "lg:h-[50svh]" },
  { place: "lg:self-end", photo: "lg:h-[60svh]" },
];

/**
 * On large screens the section holds still while scrolling carries the photos
 * sideways. On touch, and without scroll-driven animation, it is a swipe row.
 */
export function Lookbook({ looks }: { looks: Look[] }) {
  const ref = useRef<HTMLElement>(null);

  // Tabbing to a photo that is still off screen scrolls the page to it.
  const follow = (e: FocusEvent<HTMLElement>) => {
    const section = ref.current;
    const track = section?.querySelector<HTMLElement>(".look-track");
    const item = e.target.closest<HTMLElement>("li");
    if (!section || !track || !item || !e.target.matches(":focus-visible")) return;
    const room = section.offsetHeight - window.innerHeight;
    const travel = track.offsetWidth - window.innerWidth;
    if (room <= 0 || travel <= 0) return;
    const wanted =
      item.offsetLeft - (window.innerWidth - item.offsetWidth) / 2;
    const share = Math.min(1, Math.max(0, wanted / travel));
    window.scrollTo({
      top: section.getBoundingClientRect().top + window.scrollY + share * room,
    });
  };

  return (
    <section
      ref={ref}
      onFocus={follow}
      className="look relative bg-foreground text-background"
    >
      <div className="look-stage no-scrollbar overflow-x-auto py-14 lg:h-[calc(100svh-4.25rem)] lg:min-h-[34rem] max-lg:snap-x max-lg:snap-mandatory max-lg:scroll-px-4 lg:py-10">
        <ul className="look-track relative flex w-max gap-4 px-4 lg:h-full lg:gap-[5vw] lg:px-[6vw]">
          <li className="flex w-[74vw] max-w-80 snap-start flex-col justify-center lg:w-[34vw] lg:max-w-none">
            <h2 className="font-heading text-[clamp(3.25rem,8vw,8.5rem)] leading-[0.95] tracking-[-0.025em]">
              Up close,
              <br /> <em className="text-accent">in motion</em>
            </h2>
          </li>
          {looks.map((look, i) => (
            <li
              key={look.slug}
              className={`w-[70vw] max-w-80 shrink-0 snap-start lg:w-auto lg:max-w-none ${FRAMES[i % FRAMES.length].place}`}
            >
              <Link
                href={`/product/${look.slug}`}
                className="group block"
              >
                <span
                  className={`relative block aspect-[2/3] overflow-hidden rounded-2xl bg-primary ${FRAMES[i % FRAMES.length].photo}`}
                >
                  <Image
                    src={look.photo}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 32vw, 70vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </span>
                <span className="flex items-baseline justify-between gap-4 pt-3 lg:w-0 lg:min-w-full">
                  <span className="truncate font-heading text-xl underline-offset-4 group-hover:underline">
                    {look.name}
                  </span>
                  <span className="tabular-nums">${look.price.toFixed(2)}</span>
                </span>
              </Link>
            </li>
          ))}
          <li className="flex w-[60vw] max-w-72 snap-start items-center lg:w-[24vw] lg:max-w-none">
            <Link
              href="/shop"
              className="font-heading text-4xl leading-tight underline decoration-accent decoration-2 underline-offset-8 hover:text-accent lg:text-6xl"
            >
              See the whole collection
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef, type FocusEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { hangSilk } from "@/lib/silk";

export interface Look {
  slug: string;
  name: string;
  price: number;
  photo: string;
}

// How long each silk hangs on large screens.
const LENGTHS = [
  "lg:h-[62svh]",
  "lg:h-[48svh]",
  "lg:h-[67svh]",
  "lg:h-[53svh]",
  "lg:h-[60svh]",
];

/**
 * Photos hang from a line as silk that swings and ripples. On large screens the
 * section holds still while scrolling carries the line sideways. On touch, and
 * without scroll-driven animation, it is a swipe row. With reduced motion, or
 * without WebGL, the photos hang still.
 */
export function Lookbook({ looks }: { looks: Look[] }) {
  const ref = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = canvas?.parentElement;
    const track = stage?.querySelector<HTMLElement>(".look-track");
    if (!canvas || !stage || !track) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return hangSilk(stage, canvas, track) ?? undefined;
  }, []);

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
      className="look relative overflow-x-clip bg-accent"
    >
      <div className="look-stage relative">
        <div className="look-scroll no-scrollbar overflow-x-auto pt-12 pb-14 lg:h-[calc(100svh-4.25rem)] lg:min-h-[34rem] max-lg:snap-x max-lg:snap-mandatory max-lg:scroll-px-[18vw] lg:pt-12 lg:pb-8">
          <ul className="look-track relative flex w-max gap-[7vw] px-4 before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-primary lg:h-full lg:gap-[5vw] lg:px-[6vw]">
            <li className="flex w-[56vw] max-w-64 snap-start flex-col justify-center lg:w-[34vw] lg:max-w-none">
              <h2 className="font-heading text-[clamp(3.25rem,8vw,8.5rem)] leading-[0.95] tracking-[-0.025em]">
                Up close,
                <br /> <em>in motion</em>
              </h2>
              <p className="mt-4 max-w-[16rem] leading-normal motion-reduce:hidden md:text-lg">
                Brush the silk, or give the line a push.
              </p>
            </li>
            {looks.map((look, i) => (
              <li
                key={look.slug}
                className="w-[64vw] max-w-72 shrink-0 snap-start lg:w-auto lg:max-w-none lg:self-start"
              >
                <Link
                  href={`/product/${look.slug}`}
                  className="group block"
                >
                  <span
                    data-silk=""
                    className={`silk relative block aspect-[2/3] ${LENGTHS[i % LENGTHS.length]}`}
                  >
                    {[0, 50, 100].map((left) => (
                      <span
                        key={left}
                        className="absolute -top-2.5 z-10 h-6 w-2 -translate-x-1/2 rounded-full bg-foreground"
                        style={{ left: `${left}%` }}
                      />
                    ))}
                    <Image
                      src={look.photo}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 32vw, 64vw"
                      draggable={false}
                      className="object-cover"
                    />
                  </span>
                  <span className="flex items-baseline justify-between gap-4 pt-6 lg:w-0 lg:min-w-full">
                    <span className="line-clamp-2 font-heading text-xl leading-tight underline-offset-4 lg:line-clamp-1 group-hover:underline">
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
                className="font-heading text-4xl leading-tight underline decoration-primary decoration-2 underline-offset-8 hover:text-primary lg:text-6xl"
              >
                See the whole collection
              </Link>
            </li>
          </ul>
        </div>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full"
        />
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PETAL_BOX, PETALS } from "./tulip";

export interface ColorChapter {
  name: string;
  swatch: string;
  pieces: { slug: string; name: string; price: number; photo: string }[];
}

/** Dark text on light colors, cream text on dark ones. */
function textOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? "#2b2019" : "#fffbf7";
}

const NEUTRALS = new Set(["Black", "White", "Cream", "Grey", "Brown"]);

/** Picking a color turns the whole section that color. */
export function ColorStory({ chapters }: { chapters: ColorChapter[] }) {
  // Open on a real color when there is one, not on black or white.
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      chapters.findIndex((c) => c.pieces.length === 3 && !NEUTRALS.has(c.name))
    )
  );
  const chapter = chapters[index];

  return (
    <section
      style={{
        backgroundColor: chapter.swatch,
        color: textOn(chapter.swatch),
      }}
      className="overflow-clip transition-colors duration-700"
    >
      <div className="container mx-auto px-4 py-16 md:px-6 md:py-24">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center lg:gap-16">
          <div>
            <h2 className="font-heading text-3xl md:text-4xl">
              What are you in the mood for?
            </h2>
            <p
              key={chapter.name}
              aria-live="polite"
              className="color-word mt-2 font-heading text-[clamp(5.5rem,14vw,13rem)] leading-[1.05] tracking-[-0.03em] italic"
            >
              {chapter.name}
            </p>
            <div
              role="group"
              aria-label="Choose a color"
              className="-ml-1.5 mt-6 flex flex-wrap gap-0.5"
            >
              {chapters.map((c, i) => (
                <button
                  key={c.name}
                  type="button"
                  aria-label={c.name}
                  title={c.name}
                  aria-pressed={i === index}
                  onClick={() => setIndex(i)}
                  className="group flex size-12 items-center justify-center rounded-full outline-current focus-visible:outline-2"
                >
                  <svg
                    viewBox={PETAL_BOX}
                    aria-hidden="true"
                    className="size-8 overflow-visible transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-rotate-12 group-aria-pressed:scale-125 group-aria-pressed:-rotate-45"
                  >
                    <path
                      d={PETALS[1]}
                      fill={c.swatch}
                      stroke="currentColor"
                      strokeWidth="14"
                    />
                  </svg>
                </button>
              ))}
            </div>
            <Link
              href={`/shop?color=${chapter.name}`}
              className="mt-8 inline-flex min-h-11 items-center text-lg underline underline-offset-8"
            >
              Shop everything in {chapter.name.toLowerCase()}
            </Link>
          </div>

          <ul className="flex items-start gap-3 md:gap-5">
            {chapter.pieces.map((piece, i) => (
              <li
                key={chapter.name + piece.slug}
                style={{ animationDelay: `${i * 90}ms` }}
                className={`color-piece min-w-0 flex-1 ${i === 1 ? "mt-10 md:mt-20" : ""} ${
                  i === 2 ? "hidden sm:block" : ""
                } ${chapter.pieces.length === 1 ? "max-w-sm" : ""}`}
              >
                <Link href={`/product/${piece.slug}`} className="group block">
                  <span className="relative block aspect-[2/3] overflow-hidden rounded-2xl">
                    <Image
                      src={piece.photo}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 20vw, 50vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </span>
                  <span className="mt-3 block leading-snug underline-offset-4 group-hover:underline">
                    {piece.name}
                  </span>
                  <span className="mt-1 block font-medium tabular-nums">
                    ${piece.price.toFixed(2)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buzz } from "@/lib/haptics";
import { useCart } from "./cart-provider";
import { PETALS } from "./tulip";

export interface GardenPiece {
  id: string;
  slug: string;
  name: string;
  price: number;
  photo: string;
  category: string;
  /** Petal colors: the large one, then the small one. */
  petals: [string, string];
  /** The variant added to the bag with a bouquet. */
  size?: string;
  color?: string;
}

// Repeats every seven flowers, so the field looks grown rather than arranged.
const HEIGHTS = [76, 56, 86, 64, 93, 50, 80];
const REACH = 190;

const FIREFLIES = Array.from({ length: 16 }, (_, i) => ({
  left: `${(i * 61 + 7) % 96}%`,
  top: `${30 + ((i * 37) % 55)}%`,
  "--fly-x": `${((i * 29) % 90) - 45}px`,
  "--fly-y": `${-30 - ((i * 43) % 70)}px`,
  animationDuration: `${5 + (i % 5) * 1.3}s, ${1.7 + (i % 4) * 0.6}s`,
  animationDelay: `${-i * 1.1}s, ${-i * 0.7}s`,
}));

const never = () => () => {};
/** Whether it is dark outside for whoever is looking. */
const isLate = () => {
  const hour = new Date().getHours();
  return hour >= 18 || hour < 6;
};

/** The brightest flower, which starts out picked. */
function brightest(pieces: GardenPiece[]): string[] {
  const vivid = ({ petals: [hex] }: GardenPiece) => {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return Math.max(...rgb) - Math.min(...rgb);
  };
  return [...pieces]
    .sort((a, b) => vivid(b) - vivid(a))
    .slice(0, 1)
    .map((p) => p.id);
}

/** One piece from each of three categories, topped up from the rest. */
function pickBouquet(pieces: GardenPiece[], previous: string[]): string[] {
  const shuffled = pieces
    .map((piece) => ({ piece, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ piece }) => piece);
  // Prefer pieces that were not in the last bouquet.
  const fresh = [
    ...shuffled.filter((p) => !previous.includes(p.id)),
    ...shuffled.filter((p) => previous.includes(p.id)),
  ];
  const picked: GardenPiece[] = [];
  for (const piece of fresh) {
    if (picked.length === 3) break;
    if (!picked.some((p) => p.category === piece.category)) picked.push(piece);
  }
  for (const piece of fresh) {
    if (picked.length === 3) break;
    if (!picked.includes(piece)) picked.push(piece);
  }
  return picked.map((p) => p.id);
}

/**
 * Every flower is a product. They lean away from the pointer and spring back.
 * After dark, or at a tap on the sun, the garden sleeps until a flower is woken.
 */
export function Garden({ pieces }: { pieces: GardenPiece[] }) {
  const { addItem, setOpen } = useCart();
  const [picked, setPicked] = useState(() => brightest(pieces));
  const late = useSyncExternalStore(never, isLate, () => false);
  const [chosenNight, setChosenNight] = useState<boolean | null>(null);
  const night = chosenNight ?? late;
  const sectionRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLUListElement>(null);
  const pointer = useRef<{ x: number; speed: number } | null>(null);
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    const field = fieldRef.current;
    const section = sectionRef.current;
    if (!field || !section || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const stems = [...field.querySelectorAll<HTMLElement>("[data-stem]")].map(
      (el) => ({ el, angle: 0, velocity: 0 })
    );
    let frame = 0;
    let last = 0;
    let owed = 0;
    // Scrolling blows through the flowers.
    let wind = 0;
    // Phones that say how they are held let the flowers lean with them.
    let tilt = 0;

    const step = (now: number) => {
      // Advance in 60ths of a second, so every screen gets the same spring.
      owed = last ? Math.min(owed + (now - last) * 0.06, 6) : 1;
      last = now;
      const ticks = Math.floor(owed);
      owed -= ticks;
      const p = pointer.current;
      const left = field.getBoundingClientRect().left;
      let moving = false;
      for (const stem of stems) {
        let target = wind + tilt;
        if (p) {
          const item = stem.el.parentElement as HTMLElement;
          const distance = left + item.offsetLeft + item.offsetWidth / 2 - p.x;
          const near = Math.max(0, 1 - Math.abs(distance) / REACH);
          target += Math.sign(distance) * near * 20 + p.speed * near * 0.5;
        }
        for (let i = 0; i < ticks; i++) {
          stem.velocity = (stem.velocity + (target - stem.angle) * 0.06) * 0.88;
          stem.angle += stem.velocity;
        }
        stem.el.style.rotate = `${stem.angle.toFixed(2)}deg`;
        if (Math.abs(stem.velocity) > 0.01 || Math.abs(target - stem.angle) > 0.05) {
          moving = true;
        }
      }
      if (p) p.speed *= 0.9 ** ticks;
      wind *= 0.88 ** ticks;
      if (Math.abs(wind) > 0.05) moving = true;
      // Rest once everything has settled; the next movement wakes it again.
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    wake.current = () => {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(step);
    };

    const scroller = field.parentElement as HTMLElement;
    let pageY = window.scrollY;
    let fieldX = scroller.scrollLeft;
    const blow = () => {
      const push =
        (window.scrollY - pageY) * 0.12 - (scroller.scrollLeft - fieldX) * 0.3;
      pageY = window.scrollY;
      fieldX = scroller.scrollLeft;
      wind = Math.max(-16, Math.min(16, wind + push));
      wake.current();
    };
    const lean = (e: DeviceOrientationEvent) => {
      const next = Math.max(-14, Math.min(14, (e.gamma ?? 0) * 0.4));
      if (Math.abs(next - tilt) < 0.6) return;
      tilt = next;
      wake.current();
    };
    // Out of sight, the garden costs nothing.
    const watch = new IntersectionObserver(([entry]) => {
      section.toggleAttribute("data-away", !entry.isIntersecting);
      if (entry.isIntersecting) {
        pageY = window.scrollY;
        window.addEventListener("scroll", blow, { passive: true });
        window.addEventListener("deviceorientation", lean);
      } else {
        window.removeEventListener("scroll", blow);
        window.removeEventListener("deviceorientation", lean);
      }
    });
    watch.observe(section);
    scroller.addEventListener("scroll", blow, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("scroll", blow);
      window.removeEventListener("deviceorientation", lean);
      scroller.removeEventListener("scroll", blow);
    };
  }, []);

  const move = (e: PointerEvent) => {
    const last = pointer.current;
    const speed = last ? Math.max(-40, Math.min(40, e.clientX - last.x)) : 0;
    pointer.current = { x: e.clientX, speed };
    wake.current();
  };
  const leave = () => {
    pointer.current = null;
    wake.current();
  };

  const chosen = picked.flatMap((id) => pieces.find((p) => p.id === id) ?? []);
  const total = chosen.reduce((sum, p) => sum + p.price, 0);
  const bouquet = chosen.length > 1;

  const addBouquet = () => {
    chosen.forEach((piece) =>
      addItem({
        productId: piece.id,
        slug: piece.slug,
        name: piece.name,
        price: piece.price,
        image: piece.photo,
        quantity: 1,
        size: piece.size,
        color: piece.color,
      })
    );
    setOpen(true);
  };

  return (
    <section
      ref={sectionRef}
      onPointerMove={move}
      onPointerLeave={leave}
      onPointerCancel={leave}
      data-night={night || undefined}
      className="garden relative isolate overflow-clip"
      style={
        {
          "--picked": chosen[0]?.petals[0] ?? "#fbe0d1",
        } as CSSProperties
      }
    >
      <div aria-hidden="true" className="garden-dusk absolute -z-10" />
      <div aria-hidden="true" className="garden-night absolute inset-0 -z-10" />
      <div aria-hidden="true" className="garden-fireflies absolute inset-0 -z-10">
        {FIREFLIES.map((style, i) => (
          <span key={i} style={style as CSSProperties} />
        ))}
      </div>
      <button
        type="button"
        aria-pressed={night}
        aria-label="Night in the garden"
        onClick={() => {
          buzz([8, 30, 8]);
          setChosenNight(!night);
        }}
        className="garden-sky absolute top-6 right-4 z-20 size-16 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring md:top-8 md:right-8 md:size-24"
      >
        <span className="garden-sun" />
        <span className="garden-moon" />
      </button>
      <div className="container mx-auto grid gap-3 px-4 pt-7 md:gap-8 md:px-6 md:pt-20 lg:h-[max(31rem,60svh)] lg:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
        <div>
          <h2 className="font-heading text-[clamp(3.25rem,8.5vw,8.5rem)] leading-[0.95] tracking-[-0.025em]">
            Pick a <em>tulip</em>
          </h2>
          <p className="mt-3 max-w-[26rem] leading-normal md:mt-5 md:text-lg md:leading-relaxed">
            {night
              ? "The tulips are asleep. Tap one to wake it, or tap the moon for day."
              : "Each one is a piece from the shop. Tap a flower, or tap the sun for night."}
          </p>
          {/* On phones the buttons sit among the stems, near the thumb. */}
          <div className="mt-7 flex flex-wrap gap-3 max-md:absolute max-md:inset-x-4 max-md:bottom-8 max-md:z-20 max-md:justify-center max-md:gap-2">
            <Button
              size="lg"
              className="h-13 rounded-full px-8 text-base max-md:px-5"
              onClick={() => {
                buzz([10, 40, 18]);
                setPicked((last) => pickBouquet(pieces, last));
              }}
            >
              {bouquet ? "Pick another" : "Pick me a bouquet"}
            </Button>
            {bouquet && (
              <Button
                size="lg"
                variant="outline"
                className="h-13 rounded-full bg-background px-8 text-base text-foreground max-md:px-5"
                onClick={addBouquet}
              >
                Add all, ${total.toFixed(2)}
              </Button>
            )}
          </div>
        </div>

        <div
          aria-live="polite"
          className="relative z-10 flex h-[13.25rem] items-center justify-center md:h-[26rem] lg:h-full"
        >
          {chosen.length > 0 && (
            <ul
              className={`flex w-full justify-center ${bouquet ? "gap-2 md:gap-4" : ""}`}
            >
              {chosen.map((piece, i) => (
                <li
                  key={picked.join() + piece.id}
                  className={`garden-pick min-w-0 ${
                    bouquet
                      ? `flex-1 ${i === 1 ? "" : "mt-4 md:mt-16"}`
                      : "w-full md:w-72 lg:w-[min(23rem,40svh)]"
                  }`}
                  style={
                    {
                      "--turn": bouquet ? `${(i - 1) * 9}deg` : "0deg",
                      animationDelay: `${i * 130}ms`,
                    } as CSSProperties
                  }
                >
                  <Link
                    href={`/product/${piece.slug}`}
                    className={`group ${bouquet ? "block" : "flex items-center gap-4 md:block"}`}
                  >
                    <span
                      className={`petal-mask relative block aspect-square ${bouquet ? "" : "w-[11.5rem] shrink-0 md:w-auto"}`}
                      style={{ backgroundColor: piece.petals[0] }}
                    >
                      <Image
                        src={piece.photo}
                        alt=""
                        fill
                        sizes={
                          bouquet
                            ? "(min-width: 1024px) 18vw, 32vw"
                            : "(min-width: 768px) 30rem, 18rem"
                        }
                        className="object-cover object-top origin-[100%_0] scale-125 transition-transform duration-700 group-hover:scale-[1.32]"
                      />
                    </span>
                    <span className="block min-w-0">
                      <span
                        className={`mt-3 block font-heading leading-tight underline-offset-4 group-hover:underline ${
                          bouquet ? "text-base md:text-xl" : "text-xl md:text-2xl"
                        }`}
                      >
                        {piece.name}
                      </span>
                      <span className="mt-1 block text-sm tabular-nums md:text-base">
                        ${piece.price.toFixed(2)}
                        {bouquet && piece.color && `, ${piece.color}`}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="no-scrollbar -mt-14 overflow-x-auto overflow-y-hidden pt-14">
        <ul
          ref={fieldRef}
          aria-label="Flowers"
          className="relative flex h-[clamp(12.5rem,100svh-30.75rem,21rem)] w-max min-w-full items-end px-6 md:h-[24rem] lg:px-10"
        >
          {pieces.map((piece, i) => {
            const isPicked = picked.includes(piece.id);
            return (
              <li
                key={piece.id}
                className="relative h-full w-[4.4rem] shrink-0 grow md:w-20 lg:w-0 lg:shrink"
                style={{ zIndex: HEIGHTS[i % 7] < 70 ? 2 : 1 }}
              >
                <div
                  data-stem
                  className="absolute bottom-0 left-1/2 w-[8.5rem] origin-bottom -translate-x-1/2 md:w-[10rem]"
                  style={{ height: `${HEIGHTS[i % 7]}%` }}
                >
                  <button
                    type="button"
                    aria-pressed={isPicked}
                    aria-label={`${piece.name}, $${piece.price.toFixed(2)}`}
                    onClick={() => {
                      buzz();
                      setPicked([piece.id]);
                    }}
                    className="flower group absolute inset-0 origin-bottom outline-none"
                    style={
                      {
                        "--sway": `${3.6 + (i % 5) * 0.5}s`,
                        "--wait": `${-(i * 0.73)}s`,
                        "--nod": `${(i % 9) * 60}ms`,
                        "--glow": piece.petals[0],
                      } as CSSProperties
                    }
                  >
                    <span className="flower-glow" />
                    <Flower petals={piece.petals} flip={i % 2 === 1} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** The logo's petals, upright on a stem that runs down out of view. */
export function Flower({ petals, flip }: { petals: [string, string]; flip: boolean }) {
  return (
    <svg
      viewBox="0 0 400 1000"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      className={`pointer-events-none size-full overflow-visible text-primary ${flip ? "-scale-x-100" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="15"
      strokeMiterlimit="8"
    >
      <path d="M200 395C186 560 222 720 204 1500" />
      <path
        d="M208 900C216 770 270 690 352 664C362 768 312 862 208 934"
        fill="#a9b18f"
      />
      <g className="flower-head">
        <g transform="translate(200 400) rotate(-41) translate(-485 -455)">
          <path d={PETALS[0]} fill={petals[1]} />
          <path d={PETALS[1]} fill={petals[0]} />
          <path d="M662 250C664 310 640 354 588 356" />
        </g>
      </g>
      {/* A generous tap target around the head. */}
      <rect
        x="10"
        y="0"
        width="380"
        height="440"
        fill="transparent"
        stroke="none"
        className="pointer-events-auto cursor-pointer"
      />
    </svg>
  );
}

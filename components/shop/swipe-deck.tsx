"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { Heart, Undo2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { buzz } from "@/lib/haptics";
import { useCart } from "./cart-provider";
import { Flower, type GardenPiece } from "./garden";
import { Tulip } from "./tulip";
import { setSaved, useWishlist } from "./wishlist";

export interface SwipePiece extends GardenPiece {
  photos: string[];
}

interface Choice {
  piece: SwipePiece;
  liked: boolean;
  /** Already in the saved list before this swipe, so undo leaves it there. */
  wasSaved: boolean;
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Swipe right to save, left to skip. Saved pieces grow into a bouquet. */
export function SwipeDeck({ pieces }: { pieces: SwipePiece[] }) {
  const { addItem, setOpen } = useCart();
  const saved = useWishlist();
  const [deck, setDeck] = useState(pieces);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [finished, setFinished] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const flying = useRef<Animation | null>(null);
  const grab = useRef<{ x: number; y: number; time: number } | null>(null);
  const [photo, setPhoto] = useState(0);

  const liked = choices.filter((c) => c.liked).map((c) => c.piece);
  const top = deck[choices.length];
  const done = finished || !top;
  const last = choices.at(-1);

  const place = (dx: number, dy = 0) => {
    const stage = stageRef.current;
    if (!stage) return;
    const pull = Math.max(-1, Math.min(1, dx / (stage.offsetWidth * 0.4)));
    stage.style.setProperty("--dx", `${dx}px`);
    stage.style.setProperty("--dy", `${dy}px`);
    stage.style.setProperty("--pull", `${pull}`);
    stage.style.setProperty("--reveal", `${Math.abs(pull)}`);
  };

  const topCard = () =>
    stageRef.current?.querySelector<HTMLElement>("[data-top]") ?? null;

  const choose = async (like: boolean, thrown = false) => {
    if (busy.current || !top) return;
    busy.current = true;
    buzz(like ? [10, 40, 18] : 8);
    const card = topCard();
    const stage = stageRef.current;
    if (card && stage && !still()) {
      const side = like ? 1 : -1;
      const from = getComputedStyle(card).transform;
      stage.dataset.settling = "";
      stage.style.setProperty("--pull", `${side}`);
      stage.style.setProperty("--reveal", "1");
      const fling = card.animate(
        [
          { transform: from === "none" ? "translate(0, 0)" : from },
          {
            transform: `translate(${side * (innerWidth / 2 + card.offsetWidth)}px, -4%) rotate(${side * 24}deg)`,
          },
        ],
        {
          // A thrown card keeps its speed; a tapped button starts from rest.
          duration: thrown ? 280 : 380,
          easing: thrown ? "cubic-bezier(0.2, 0.5, 0.6, 1)" : "cubic-bezier(0.5, 0, 0.75, 0.6)",
          fill: "forwards",
        }
      );
      flying.current = fling;
      // Never let a stalled animation hold up the deck.
      await Promise.race([
        fling.finished.catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 550)),
      ]);
    }
    const wasSaved = saved.includes(top.id);
    if (like) setSaved(top.id, true);
    // Swap cards and reset the pull in one paint, so the next card stays put.
    flushSync(() => {
      setPhoto(0);
      setChoices((all) => [...all, { piece: top, liked: like, wasSaved }]);
    });
    flying.current = null;
    if (stage) delete stage.dataset.settling;
    place(0);
    busy.current = false;
  };

  const undo = () => {
    if (busy.current || !last) return;
    if (last.liked && !last.wasSaved) setSaved(last.piece.id, false);
    flushSync(() => {
      setFinished(false);
      setPhoto(0);
      setChoices((all) => all.slice(0, -1));
    });
    const side = last.liked ? 1 : -1;
    if (!still()) {
      topCard()?.animate(
        [
          { transform: `translate(${side * innerWidth}px, 0) rotate(${side * 20}deg)` },
          { transform: "none" },
        ],
        { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    }
  };

  const springBack = () => {
    const card = topCard();
    const from = card && getComputedStyle(card).transform;
    const stage = stageRef.current;
    if (stage) stage.dataset.settling = "";
    place(0);
    if (card && from && !still()) {
      card.animate([{ transform: from }, { transform: "none" }], {
        duration: 450,
        easing: "cubic-bezier(0.3, 1.3, 0.5, 1)",
      });
    }
  };

  // The finger is followed on the stage, not the card, so a quick next swipe
  // can start while the last card is still on its way out.
  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as Element).closest("a")) return;
    if (busy.current) {
      flying.current?.finish();
    } else {
      topCard()
        ?.getAnimations()
        .forEach((animation) => animation.cancel());
      delete e.currentTarget.dataset.settling;
    }
    grab.current = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const from = grab.current;
    if (from && !busy.current) {
      place(e.clientX - from.x, (e.clientY - from.y) * 0.4);
    }
  };
  const up = (e: PointerEvent<HTMLElement>) => {
    const from = grab.current;
    if (!from || !top) return;
    grab.current = null;
    const dx = e.clientX - from.x;
    const box = e.currentTarget.getBoundingClientRect();
    if (Math.hypot(dx, e.clientY - from.y) < 8) {
      springBack();
      const step = e.clientX > box.left + box.width / 2 ? 1 : -1;
      setPhoto((n) => Math.max(0, Math.min(top.photos.length - 1, n + step)));
      return;
    }
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - from.time);
    const far = Math.abs(dx) > box.width * 0.28;
    if (far || (speed > 0.5 && Math.abs(dx) > 30)) void choose(dx > 0, true);
    else springBack();
  };
  const cancel = () => {
    if (grab.current) springBack();
    grab.current = null;
  };

  const restart = () => {
    setDeck(
      pieces
        .map((piece) => ({ piece, order: Math.random() }))
        .sort((a, b) => a.order - b.order)
        .map(({ piece }) => piece)
    );
    setChoices([]);
    setFinished(false);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (done || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    // Leave the arrows alone while the bag or the menu is open.
    if (document.querySelector("[role=dialog]")) return;
    if (e.key === "ArrowRight") void choose(true);
    if (e.key === "ArrowLeft") void choose(false);
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  if (done) {
    const total = liked.reduce((sum, p) => sum + p.price, 0);
    return (
      <section className="min-h-[80svh] bg-secondary">
        <div className="container mx-auto px-4 py-10 md:px-6 md:py-16">
          {liked.length === 0 ? (
            <div className="flex flex-col items-start gap-5">
              <Tulip className="h-40 text-ring" />
              <h1 className="font-heading text-4xl md:text-6xl">
                Nothing this time
              </h1>
              <p className="max-w-prose text-lg">
                New pieces arrive often. Go around again, or see the whole
                collection side by side.
              </p>
            </div>
          ) : (
            <>
              <h1 className="font-heading text-5xl leading-none md:text-7xl">
                Your <em>bouquet</em>
              </h1>
              <p className="mt-4 max-w-prose text-lg">
                {liked.length === 1
                  ? "One piece you love, saved on this device."
                  : `${liked.length} pieces you love, saved on this device.`}
              </p>
              <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">
                {liked.map((piece, i) => (
                  <li
                    key={piece.id}
                    className="garden-pick"
                    style={
                      {
                        "--turn": `${i % 2 ? 3 : -3}deg`,
                        animationDelay: `${Math.min(i, 8) * 90}ms`,
                      } as CSSProperties
                    }
                  >
                    <Link href={`/product/${piece.slug}`} className="group block">
                      <span
                        className="petal-mask relative block aspect-square"
                        style={{ backgroundColor: piece.petals[0] }}
                      >
                        <Image
                          src={piece.photo}
                          alt=""
                          fill
                          sizes="(min-width: 768px) 22vw, 46vw"
                          className="object-cover object-[50%_12%]"
                        />
                      </span>
                      <span className="mt-3 block font-heading text-lg leading-tight underline-offset-4 group-hover:underline">
                        {piece.name}
                      </span>
                      <span className="mt-1 block text-sm">
                        ${piece.price.toFixed(2)}
                        {piece.color && `, ${piece.color}`}
                        {piece.size && `, ${piece.size}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="mt-10 flex flex-wrap gap-3">
            {liked.length > 0 && (
              <Button
                size="lg"
                className="h-13 rounded-full px-8 text-base"
                onClick={() => {
                  liked.forEach((piece) =>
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
                  buzz([10, 40, 18]);
                  setOpen(true);
                }}
              >
                {liked.length === 1 ? "Add to bag" : `Add all ${liked.length}`}, $
                {total.toFixed(2)}
              </Button>
            )}
            <Button
              size="lg"
              variant="outline"
              className="h-13 rounded-full bg-background px-8 text-base"
              onClick={restart}
            >
              Swipe again
            </Button>
            <Link
              href="/shop"
              className={buttonVariants({
                variant: "ghost",
                size: "lg",
                className: "h-13 rounded-full px-6 text-base",
              })}
            >
              See the collection
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="overflow-clip transition-colors duration-700"
      style={{
        backgroundColor: `color-mix(in oklab, ${top.petals[0]} 26%, #fbe0d1)`,
      }}
    >
      <div className="mx-auto flex h-[calc(100svh-8.25rem-env(safe-area-inset-bottom))] min-h-[26rem] max-w-md flex-col px-4 pt-1 pb-8 lg:h-[calc(100svh-6.25rem)] lg:pb-5">
        <h1 className="sr-only">Swipe to your style</h1>
        <div className="flex h-12 shrink-0 items-end justify-between gap-3 pb-1">
          {liked.length === 0 ? (
            <p className="self-center text-sm">
              Swipe right to save, left to skip
            </p>
          ) : (
            <>
              <ul aria-hidden="true" className="flex h-11 min-w-0 flex-1 overflow-clip pl-1">
                {liked.map((piece) => (
                  <li key={piece.id} className="sprout w-6 min-w-1 shrink">
                    <div className="h-14 w-8">
                      <Flower petals={piece.petals} flip={false} />
                    </div>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setFinished(true)}
                className="min-h-11 shrink-0 self-center font-medium underline underline-offset-4"
              >
                See my bouquet
              </button>
            </>
          )}
        </div>

        <div
          ref={stageRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          className="swipe-stage relative min-h-0 flex-1 cursor-grab touch-pan-y select-none active:cursor-grabbing"
        >
          {deck
            .slice(choices.length, choices.length + 3)
            .map((piece, depth) => (
              <SwipeCard
                key={piece.id}
                piece={piece}
                depth={depth}
                photo={depth === 0 ? photo : 0}
              />
            ))}
        </div>

        <div className="mt-6 flex shrink-0 items-center justify-center gap-5 lg:mt-7">
          <button
            type="button"
            aria-label={`Skip ${top.name}`}
            onClick={() => choose(false)}
            className="flex size-14 items-center justify-center rounded-full bg-background shadow-md transition-transform active:scale-90"
          >
            <X className="size-6" />
          </button>
          <button
            type="button"
            aria-label="Undo the last swipe"
            disabled={!last}
            onClick={undo}
            className="flex size-11 items-center justify-center rounded-full bg-background shadow-md transition-transform active:scale-90 disabled:opacity-40"
          >
            <Undo2 className="size-5" />
          </button>
          <button
            type="button"
            aria-label={`Save ${top.name}`}
            onClick={() => choose(true)}
            className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform active:scale-90"
          >
            <Heart className="size-6 fill-current" />
          </button>
        </div>
        <p aria-live="polite" className="sr-only">
          {last && `${last.liked ? "Saved" : "Skipped"} ${last.piece.name}. `}
          {top.name}, ${top.price.toFixed(2)}, {choices.length + 1} of{" "}
          {deck.length}
        </p>
      </div>
    </section>
  );
}

function SwipeCard({
  piece,
  depth,
  photo,
}: {
  piece: SwipePiece;
  depth: number;
  photo: number;
}) {
  const isTop = depth === 0;

  return (
    <article
      data-top={isTop ? "" : undefined}
      aria-hidden={!isTop}
      inert={!isTop}
      className="swipe-card absolute inset-0 overflow-hidden rounded-3xl bg-background shadow-lg"
      style={{ zIndex: 20 - depth }}
    >
      <div
        className="absolute inset-0"
        style={{ backgroundColor: piece.petals[0] }}
      >
        {piece.photos.map(
          (src, i) =>
            // The next photo loads once this card is on top.
            (i === photo || (isTop && i <= photo + 1)) && (
              <Image
                key={src}
                src={src}
                alt={i === photo ? piece.name : ""}
                fill
                draggable={false}
                loading="eager"
                fetchPriority={isTop && i === photo ? "high" : "auto"}
                sizes="(min-width: 448px) 26rem, 92vw"
                className={`object-cover object-[50%_15%] ${i === photo ? "" : "invisible"}`}
              />
            )
        )}
        {piece.photos.length > 1 && (
          <div aria-hidden="true" className="absolute inset-x-4 top-3 flex gap-1.5">
            {piece.photos.map((src, i) => (
              <span
                key={src}
                className={`h-1 flex-1 rounded-full shadow-sm ${i === photo ? "bg-background" : "bg-background/45"}`}
              />
            ))}
          </div>
        )}
        {isTop && (
          <>
            <span aria-hidden="true" className="swipe-save absolute top-1/2 left-1/2 flex size-44 items-center justify-center">
              <span
                className="petal-mask absolute inset-0"
                style={{ backgroundColor: "#fbe0d1" }}
              />
              <Heart className="relative size-12 fill-primary text-primary" />
            </span>
            <span aria-hidden="true" className="swipe-skip absolute inset-0 bg-foreground" />
          </>
        )}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-linear-to-t from-foreground via-foreground/75 to-transparent px-5 pt-16 pb-3 text-background">
        <div className="min-w-0">
          <h2 className="line-clamp-2 font-heading text-xl leading-tight">{piece.name}</h2>
          <p className="tabular-nums">${piece.price.toFixed(2)}</p>
        </div>
        <Link
          href={`/product/${piece.slug}`}
          className="flex min-h-11 shrink-0 items-center font-medium underline underline-offset-4"
        >
          Details
        </Link>
      </div>
    </article>
  );
}

"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";

const control =
  "flex size-12 items-center justify-center rounded-full bg-background text-foreground transition-colors hover:bg-accent";

/** Full-screen photos. Swipe on touch, arrows or arrow keys elsewhere. */
export function Lightbox({
  images,
  name,
  index,
  onClose,
}: {
  images: string[];
  name: string;
  index: number | null;
  onClose: () => void;
}) {
  return (
    <DialogPrimitive.Root
      open={index !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Popup className="fixed inset-0 z-[60] bg-foreground outline-none">
          <DialogPrimitive.Title className="sr-only">
            Photos of {name}
          </DialogPrimitive.Title>
          <Slides images={images} name={name} start={index ?? 0} />
          <DialogPrimitive.Close
            aria-label="Close photos"
            className={`absolute top-4 right-4 ${control}`}
          >
            <X className="size-5" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Slides({
  images,
  name,
  start,
}: {
  images: string[];
  name: string;
  start: number;
}) {
  const ref = useRef<HTMLUListElement>(null);

  const move = (by: number) => {
    const el = ref.current;
    if (!el) return;
    const next = Math.round(el.scrollLeft / el.clientWidth) + by;
    el.scrollTo({
      left: ((next + images.length) % images.length) * el.clientWidth,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = start * el.clientWidth;
  }, [start]);

  return (
    <div
      className="h-full"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          move(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <ul
        ref={ref}
        tabIndex={0}
        aria-label="Photos"
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto outline-none"
      >
        {images.map((image, i) => (
          <li key={image} className="relative h-full w-full shrink-0 snap-center">
            <Image
              src={image}
              alt={`${name}, photo ${i + 1} of ${images.length}`}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </li>
        ))}
      </ul>
      {images.length > 1 && (
        <div className="absolute inset-x-0 bottom-6 hidden justify-center gap-3 md:flex">
          <button
            type="button"
            aria-label="Previous photo"
            className={control}
            onClick={() => move(-1)}
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            className={control}
            onClick={() => move(1)}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}

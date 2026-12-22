/** Folds a photo into a petal and flies it to the bag icon in the header. */
export async function flyToBag(photo: HTMLImageElement | null | undefined) {
  // The header and the tab bar both have a bag; only one is ever on show.
  const bag = [...document.querySelectorAll("[data-bag]")]
    .map((el) => el.getBoundingClientRect())
    .find((box) => box.width > 0);
  const from = photo?.getBoundingClientRect();
  if (
    !photo ||
    !bag ||
    !from ||
    from.bottom < 100 ||
    from.top > window.innerHeight - 100 ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }

  const size = Math.min(from.width, 320);
  const petal = document.createElement("img");
  petal.src = photo.currentSrc;
  petal.alt = "";
  petal.className = "petal-mask pointer-events-none fixed z-[70] object-cover";
  const startX = from.left + from.width / 2 - size / 2;
  const startY =
    Math.max(from.top, 0) +
    (Math.min(from.bottom, window.innerHeight) - Math.max(from.top, 0)) / 2 -
    size / 2;
  Object.assign(petal.style, {
    left: `${startX}px`,
    top: `${startY}px`,
    width: `${size}px`,
    height: `${size}px`,
    objectPosition: "50% 15%",
  });
  document.body.append(petal);

  const dx = bag.left + bag.width / 2 - (startX + size / 2);
  const dy = bag.top + bag.height / 2 - (startY + size / 2);
  // One continuous curve: it lifts, arcs over and drops into the bag.
  const lift = Math.min(0, dy) - 70;
  const frames = Array.from({ length: 31 }, (_, i) => {
    const t = i / 30;
    const x = dx * t * t;
    const y = 2 * (1 - t) * t * lift + t * t * dy;
    const scale = 0.06 + 0.94 * (1 - t) ** 1.4;
    return {
      transform: `translate(${x}px, ${y}px) rotate(${200 * t * t}deg) scale(${scale})`,
      opacity: Math.min(1, t * 8),
    };
  });
  try {
    await petal.animate(frames, {
      duration: 800,
      easing: "cubic-bezier(0.4, 0, 0.5, 1)",
    }).finished;
  } finally {
    petal.remove();
  }
}

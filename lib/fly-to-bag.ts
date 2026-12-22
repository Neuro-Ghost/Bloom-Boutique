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
  try {
    await petal.animate(
      [
        { transform: "scale(1.1)", opacity: 0 },
        { transform: "scale(0.9) rotate(-10deg)", opacity: 1, offset: 0.25 },
        {
          transform: `translate(${dx * 0.55}px, ${dy * 0.85 - 60}px) scale(0.4) rotate(70deg)`,
          offset: 0.7,
        },
        {
          transform: `translate(${dx}px, ${dy}px) scale(0.06) rotate(200deg)`,
          opacity: 1,
        },
      ],
      { duration: 850, easing: "cubic-bezier(0.45, 0, 0.3, 1)" }
    ).finished;
  } finally {
    petal.remove();
  }
}

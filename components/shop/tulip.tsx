export const STEMS = [
  "M338 223C400 270 424 325 424 380C424 415 412 440 395 462L282 590C245 632 227 690 227 757C227 880 325 978 448 978C570 978 668 880 668 757C668 715 655 675 635 645L567 552",
  "M485 455L335 632C308 665 297 710 297 757C297 842 364 916 448 916C533 916 598 850 598 765C598 735 590 705 573 682L513 603",
  "M750 578C700 520 655 504 616 504C575 504 540 520 512 552L398 684C380 706 371 730 371 757C371 805 405 842 451 842C497 842 531 805 531 762C531 742 525 725 515 711L472 655",
];

/** The bounds of the large petal, PETALS[1], for using it as a shape. */
export const PETAL_BOX = "480 121 309 316";

export const PETALS = [
  "M660 170L755 147L748 243L662 252Z",
  "M485 455L480 275C480 215 505 180 545 162C580 146 620 132 654 121L662 250L789 237C782 290 772 333 758 370C745 405 710 430 650 437Z",
];

/** The Bloom logo as line art, so it can be scaled, tinted and drawn in. */
export function Tulip({
  className = "",
  animate = false,
}: {
  className?: string;
  animate?: boolean;
}) {
  return (
    <svg
      viewBox="190 90 640 920"
      fill="none"
      aria-hidden="true"
      className={`${animate ? "tulip-draw" : ""} ${className}`}
    >
      <g className="tulip-petals" fill="var(--petal, var(--accent))">
        {PETALS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g stroke="currentColor" strokeWidth="32" strokeMiterlimit="8">
        {[...STEMS, ...PETALS, "M662 250C664 310 640 354 588 356"].map((d) => (
          <path key={d} d={d} pathLength={1} className="tulip-line" />
        ))}
      </g>
    </svg>
  );
}

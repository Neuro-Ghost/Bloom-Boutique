import type { CSSProperties } from "react";

const COLORS = ["#fffbf7", "#fbe0d1", "#7a5233", "#dcae9c", "#8f1d2c"];

/** One shower of petals, for the moment an order goes through. */
export function PetalRain() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          className="petal-drop petal-mask absolute -top-16"
          style={
            {
              left: `${(i * 37) % 100}%`,
              width: `${1.1 + (i % 4) * 0.45}rem`,
              height: `${1.1 + (i % 4) * 0.45}rem`,
              backgroundColor: COLORS[i % COLORS.length],
              "--drift": `${((i * 53) % 24) - 12}vw`,
              animationDelay: `${(i * 0.19) % 3.4}s`,
              animationDuration: `${4 + (i % 5) * 0.7}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

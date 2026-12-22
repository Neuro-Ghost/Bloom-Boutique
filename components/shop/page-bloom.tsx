"use client";

import { ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * Each new page opens through a petal. The key is the path alone, so changing
 * a shop filter does not replay it.
 */
export function PageBloom({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return children;
  return (
    <ViewTransition
      key={pathname}
      enter="page-in"
      exit="page-out"
      default="none"
    >
      <div>{children}</div>
    </ViewTransition>
  );
}

"use client";

import { useState, ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const isProduct = (path: string) => path.startsWith("/product/");

/**
 * Each new page opens through a petal, except to and from a product, where the
 * photo travels and the page fades in around it. The key is the path alone, so
 * changing a shop filter does not replay it.
 */
export function PageBloom({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [visit, setVisit] = useState({ now: pathname, before: "" });
  if (visit.now !== pathname) {
    setVisit({ now: pathname, before: visit.now });
  }
  if (pathname.startsWith("/admin")) return children;

  return (
    <ViewTransition
      key={pathname}
      enter={
        isProduct(visit.now) || isProduct(visit.before) ? "page-fade" : "page-in"
      }
      exit="page-out"
      default="none"
    >
      <div>{children}</div>
    </ViewTransition>
  );
}

"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Keeps storefront chrome (footer, cart) out of the admin area. */
export function StoreOnly({ children }: { children: ReactNode }) {
  return usePathname().startsWith("/admin") ? null : children;
}

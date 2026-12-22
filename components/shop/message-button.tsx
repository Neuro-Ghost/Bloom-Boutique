"use client";

import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import type { MessageChannel } from "@/lib/contact";
import { hasTabBar } from "@/lib/tab-bar";

export function ChannelIcon({ channel }: { channel: MessageChannel }) {
  if (channel.label === "WhatsApp") {
    return <MessageCircle className="size-5" aria-hidden="true" />;
  }
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

/** Floats on large screens; phones have it in the header instead. */
export function MessageButton({ channel }: { channel: MessageChannel }) {
  const pathname = usePathname();
  if (!hasTabBar(pathname)) return null;

  return (
    <a
      href={channel.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Message us on ${channel.label}`}
      className="fixed right-4 bottom-4 z-40 hidden h-11 w-11 items-center justify-center rounded-full bg-foreground text-background shadow-md ring-1 ring-background/40 transition-transform duration-300 hover:scale-110 lg:flex"
    >
      <ChannelIcon channel={channel} />
    </a>
  );
}

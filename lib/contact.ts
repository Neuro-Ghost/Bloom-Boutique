import type { SiteSettings } from "./settings";

/** Digits only, with the Lebanese country code added to local numbers. */
export function whatsappDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^00/, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `961${digits.slice(1)}`;
  return digits.length <= 8 ? `961${digits}` : digits;
}

export function instagramName(url: string): string {
  return url.replace(/\/$/, "").split("/").pop() ?? "";
}

export interface MessageChannel {
  label: "WhatsApp" | "Instagram";
  href: string;
}

/** Where shoppers can message the store: WhatsApp when a number is set, else Instagram. */
export function messageChannel(
  settings: Pick<SiteSettings, "whatsappNumber" | "instagramUrl">
): MessageChannel | null {
  const number = whatsappDigits(settings.whatsappNumber);
  if (number) return { label: "WhatsApp", href: `https://wa.me/${number}` };
  const name = instagramName(settings.instagramUrl);
  if (name) return { label: "Instagram", href: `https://ig.me/m/${name}` };
  return null;
}

/** WhatsApp can open with the message already typed; Instagram cannot. */
export function withText(channel: MessageChannel, text: string): string {
  return channel.label === "WhatsApp"
    ? `${channel.href}?text=${encodeURIComponent(text)}`
    : channel.href;
}

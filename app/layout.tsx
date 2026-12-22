import { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { CartProvider } from "@/components/shop/cart-provider";
import { Navbar } from "@/components/shop/navbar";
import { CartDrawer } from "@/components/shop/cart-drawer";
import { PageBloom } from "@/components/shop/page-bloom";
import { TabBar } from "@/components/shop/tab-bar";
import { StoreOnly } from "@/components/shop/store-only";
import { Footer } from "@/components/shop/footer";
import { MessageButton } from "@/components/shop/message-button";
import { messageChannel } from "@/lib/contact";
import { getSettings } from "@/lib/settings";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const description = `Discover elegant, modest fashion at ${settings.storeName}. Curated skirts, shirts, pants, and sets for the modern woman.`;
  return {
    metadataBase: new URL("https://www.bloombyreem.store"),
    title: {
      default: `${settings.storeName} | ${settings.storeTagline}`,
      template: `%s | ${settings.storeName}`,
    },
    description,
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: settings.storeName,
      title: `${settings.storeName} | ${settings.storeTagline}`,
      description,
      images: [{ url: "/logo.png" }],
    },
  };
}

export const viewport: Viewport = {
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const settings = await getSettings();
  const channel = messageChannel(settings);

  return (
    <html
      lang="en"
      className={`${inter.variable} ${playfair.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        <CartProvider>
          <StoreOnly>
            <Navbar channel={channel} />
            <CartDrawer />
          </StoreOnly>
          <main className="flex-1">
            <PageBloom>{children}</PageBloom>
          </main>
          <StoreOnly>
            <Footer settings={settings} />
            <TabBar />
          </StoreOnly>
          <Toaster position="top-center" richColors />
          {channel && <MessageButton channel={channel} />}
        </CartProvider>
      </body>
    </html>
  );
}

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Uploads go to Vercel Blob in production and to /uploads in development.
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
    // Few sizes and a long cache keep the number of billed transformations low.
    // Uploaded files get a new name every time, so a cached photo never goes stale.
    deviceSizes: [420, 640, 828, 1200, 1920],
    imageSizes: [96, 256],
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
};

export default nextConfig;

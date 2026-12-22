import { parseList } from "./product";

/** Identifies a file by its content, using the headers the photo storage sends. */
async function fingerprint(url: string): Promise<string> {
  if (!url.startsWith("https://")) return url;
  try {
    // Uploaded files never change, so each one is only asked about once.
    const response = await fetch(url, {
      method: "HEAD",
      cache: "force-cache",
      signal: AbortSignal.timeout(3000),
    });
    const etag = response.headers.get("etag");
    return response.ok && etag ? etag : url;
  } catch {
    return url;
  }
}

/**
 * Color photos are uploaded separately in the admin, often as a second copy of
 * a gallery photo. This points each color at the gallery's own copy, so the
 * product page does not show the same photo twice.
 */
export async function matchColorPhotos(product: {
  images: string;
  colorImages: string | null;
}): Promise<string | null> {
  const colorImages = JSON.parse(product.colorImages || "{}") as Record<
    string,
    string
  >;
  const colors = Object.entries(colorImages).filter(([, url]) => url);
  if (colors.length === 0) return product.colorImages;

  const gallery = parseList(product.images);
  const [galleryPrints, colorPrints] = await Promise.all([
    Promise.all(gallery.map(fingerprint)),
    Promise.all(colors.map(([, url]) => fingerprint(url))),
  ]);

  return JSON.stringify(
    Object.fromEntries(
      colors.map(([color, url], i) => [
        color,
        gallery[galleryPrints.indexOf(colorPrints[i])] ?? url,
      ])
    )
  );
}

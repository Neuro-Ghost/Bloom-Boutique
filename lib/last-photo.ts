/**
 * The photo that was on screen for each product, so its page can show that
 * same file at once while the sharper one loads.
 */
const photos = new Map<string, string>();

export function rememberPhoto(productId: string, link: HTMLElement) {
  const src = link.querySelector("img")?.currentSrc;
  if (src) photos.set(productId, src);
}

export function lastPhoto(productId: string) {
  return photos.get(productId);
}

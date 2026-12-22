export const PLACEHOLDER_IMAGE = "/placeholder-product.svg";

/** Products store their lists as JSON strings; a malformed one counts as empty. */
export function parseList(raw: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function firstImage(product: { images: string }): string {
  return parseList(product.images)[0] || PLACEHOLDER_IMAGE;
}

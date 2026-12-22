/**
 * Phones get a tab bar at the bottom, except where the page has its own bar
 * with the buy button.
 */
export function hasTabBar(pathname: string) {
  return !["/admin", "/product/", "/cart", "/checkout"].some((path) =>
    pathname.startsWith(path)
  );
}

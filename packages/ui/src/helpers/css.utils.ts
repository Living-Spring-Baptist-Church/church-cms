/**
 * A length custom property on the root element, in pixels, or 0 when it is unset or not a length.
 * Register the property with `@property` and `syntax: "<length>"` so the browser resolves rem,
 * calc() and env() to pixels before it is read here.
 */
export function readRootLengthInPixels(propertyName: string): number {
  const rootStyle = getComputedStyle(document.documentElement);
  const pixels = Number.parseFloat(rootStyle.getPropertyValue(propertyName));
  return Number.isNaN(pixels) ? 0 : pixels;
}

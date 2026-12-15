/**
 * jsdom lacks the pointer capture, scrolling and resize APIs that Radix Select calls when it opens.
 * Tests that open a SelectField install this so the list opens the way it does in a browser.
 */
export function installRadixPolyfill(): void {
  // Node environment tests have no DOM at all, and a real browser needs nothing.
  if (typeof Element === "undefined") {
    return;
  }
  const elementPrototype = Element.prototype;
  if (!("hasPointerCapture" in elementPrototype)) {
    Object.assign(elementPrototype, {
      hasPointerCapture: () => false,
      setPointerCapture: () => undefined,
      releasePointerCapture: () => undefined,
    });
  }
  if (!("scrollIntoView" in elementPrototype)) {
    Object.assign(elementPrototype, { scrollIntoView: () => undefined });
  }
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
}

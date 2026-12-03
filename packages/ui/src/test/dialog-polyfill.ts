/**
 * jsdom has no modal dialog yet. Tests that render the Sheet install this so showModal and close
 * change the open state and fire the close event the way a browser does.
 */
export function installDialogPolyfill(): void {
  // Node environment tests have no DOM at all, and a real browser needs nothing.
  if (typeof HTMLDialogElement === "undefined" || "showModal" in HTMLDialogElement.prototype) {
    return;
  }
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      if (this.open) {
        this.open = false;
        this.dispatchEvent(new Event("close"));
      }
    },
  });
}

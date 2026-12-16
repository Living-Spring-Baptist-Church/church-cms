export type ToastVariant = "success" | "error";

export type Toast = {
  readonly id: number;
  readonly message: string;
  readonly variant: ToastVariant;
};

/** Older toasts give way once this many are on screen, so the stack never covers the page. */
export const MAX_VISIBLE_TOASTS = 3;

const EMPTY_TOASTS: readonly Toast[] = [];

let currentToasts: readonly Toast[] = EMPTY_TOASTS;
let lastToastId = 0;
const listeners = new Set<() => void>();

function publish(nextToasts: readonly Toast[]) {
  currentToasts = nextToasts;
  listeners.forEach((listener) => {
    listener();
  });
}

/**
 * Announces the outcome of an action ("Member saved"). The store lives for the whole browser
 * session, so a toast shown just before a client navigation is still there on the next page.
 */
export function showToast(message: string, variant: ToastVariant = "success"): number {
  lastToastId += 1;
  publish([...currentToasts, { id: lastToastId, message, variant }].slice(-MAX_VISIBLE_TOASTS));
  return lastToastId;
}

export function dismissToast(toastId: number) {
  publish(currentToasts.filter((toast) => toast.id !== toastId));
}

/** Clears every toast, for example between tests. */
export function dismissAllToasts() {
  publish(EMPTY_TOASTS);
}

export function subscribeToToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function readToasts(): readonly Toast[] {
  return currentToasts;
}

/** The server render never has toasts. */
export function readServerToasts(): readonly Toast[] {
  return EMPTY_TOASTS;
}

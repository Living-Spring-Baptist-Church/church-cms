import type { Page } from "@playwright/test";

const ROUTER_DELAY_MILLISECONDS = 3000;
const RSC_REQUEST_PATTERN = /\?_rsc=/;
const PREFETCH_HEADER = "next-router-prefetch";

function isPrefetchRequest(headers: Readonly<Record<string, string>>): boolean {
  return headers[PREFETCH_HEADER] === "1";
}

/**
 * Slows every navigation fetch while letting link prefetches through. The skeleton comes from the
 * loading boundary in the prefetch, so a delayed prefetch would leave no skeleton to show.
 * Returns a counter so the test can prove the navigation really went through the slow path.
 */
export async function slowDownNavigations(page: Page): Promise<{ readonly count: () => number }> {
  let delayedNavigations = 0;
  await page.route(RSC_REQUEST_PATTERN, async (route) => {
    if (!isPrefetchRequest(route.request().headers())) {
      delayedNavigations += 1;
      await new Promise((resolve) => setTimeout(resolve, ROUTER_DELAY_MILLISECONDS));
    }
    await route.continue();
  });
  return { count: () => delayedNavigations };
}

/** Waits for the link prefetch of `pathname`, then for every part of it to settle, before a click. */
export async function waitForPrefetch(page: Page, pathname: string): Promise<void> {
  await page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === pathname &&
      isPrefetchRequest(response.request().headers()),
  );
  // A prefetch arrives in more than one request; let them all settle before clicking.
  await page.waitForLoadState("networkidle");
}

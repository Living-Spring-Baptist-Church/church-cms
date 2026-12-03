import { expect, test, type Page } from "@playwright/test";

import {
  CHURCH_NAME,
  isMobileProject,
  mainNavigation,
  moreButton,
  OVERVIEW_HEADING,
  readFocusRing,
  tabUntilFocused,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";

const ROUTER_DELAY_MILLISECONDS = 3000;
const NO_FOCUS_RING = "none";
const RSC_REQUEST_PATTERN = /\?_rsc=/;
const PREFETCH_HEADER = "next-router-prefetch";
const OVERVIEW_PATH = "/";
// More than every focusable element in the sheet, so the loop would leave it if focus were not kept inside.
const SHEET_TAB_PRESSES = 8;

function isPrefetchRequest(headers: Readonly<Record<string, string>>): boolean {
  return headers[PREFETCH_HEADER] === "1";
}

/**
 * Slows every navigation fetch while letting link prefetches through. The skeleton comes from the
 * loading boundary in the overview prefetch, so a delayed prefetch would leave no skeleton to show.
 * Returns a counter so the test can prove the navigation really went through the slow path.
 */
async function slowDownNavigations(page: Page): Promise<{ readonly count: () => number }> {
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

async function waitForOverviewPrefetch(page: Page): Promise<void> {
  await page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === OVERVIEW_PATH &&
      isPrefetchRequest(response.request().headers()),
  );
  // The overview prefetch arrives in more than one request; let them all settle before clicking.
  await page.waitForLoadState("networkidle");
}

test.describe("overview experience as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("should reveal the skip link first and move to the main content when pressed", async ({
    page,
  }) => {
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
  });

  test("should open the More sheet by keyboard, keep focus inside and return it on Escape", async ({
    page,
  }, testInfo) => {
    test.skip(
      !isMobileProject(testInfo),
      "The tab bar and More sheet only exist below the md breakpoint",
    );
    const more = moreButton(page);
    await tabUntilFocused(page, more);
    expect(await readFocusRing(more)).not.toBe(NO_FOCUS_RING);
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: "More" });
    await expect(sheet).toBeVisible();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    expect(await sheet.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
    for (let tabPress = 0; tabPress < SHEET_TAB_PRESSES; tabPress += 1) {
      await page.keyboard.press("Tab");
      const focusIsInsideOrOnBrowser = await sheet.evaluate(
        (dialog) =>
          document.activeElement === document.body || dialog.contains(document.activeElement),
      );
      expect(focusIsInsideOrOnBrowser).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(more).toBeFocused();
  });

  test("should show a visible focus ring on the overview link when tabbing on desktop", async ({
    page,
  }, testInfo) => {
    test.skip(isMobileProject(testInfo), "Desktop shows the sidebar");
    const overviewLink = mainNavigation(page).getByRole("link", { name: "Overview" });
    await tabUntilFocused(page, overviewLink);
    expect(await readFocusRing(overviewLink)).not.toBe(NO_FOCUS_RING);
  });

  test("should show skeletons, not a spinner, when the overview is slow to load", async ({
    page,
  }) => {
    const delayedNavigations = await slowDownNavigations(page);
    const overviewPrefetch = waitForOverviewPrefetch(page);
    await page.goto("/account/security");
    await overviewPrefetch;
    await page.getByRole("link", { name: `${CHURCH_NAME} home` }).click();
    await expect(page.locator('[data-slot="skeleton"]').first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: OVERVIEW_HEADING })).toHaveCount(0);
    expect(delayedNavigations.count()).toBeGreaterThan(0);
    await expect(page.locator('[role="progressbar"], .animate-spin')).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: OVERVIEW_HEADING })).toBeVisible();
  });
});

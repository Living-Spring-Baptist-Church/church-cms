import { expect, type Locator, type Page, test } from "@playwright/test";

import {
  DASHBOARD_NAME,
  dashboardHeading,
  expectNoAxeViolations,
  hasHorizontalOverflow,
  mainNavigation,
  openDashboard,
  readFocusRing,
  tabUntilFocused,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";

// LBC-61: the not found page, the Dashboard rename and the illustrated empty state, as staff see them.
const UNKNOWN_PATH = "/this-page-does-not-exist";
const UNKNOWN_NESTED_PATH = "/members/not-a-real-page/at-all";
const MEMBERS_PATH = "/members";
const NO_MATCH_MEMBERS_PATH = "/members?q=nobody-has-this-name";
const NOT_FOUND_HEADING = "Page not found";
const NOT_FOUND_MESSAGE = "The page you are looking for does not exist or may have been moved.";
const NOT_FOUND_STATUS = 404;
const TABLET_VIEWPORT = { width: 768, height: 1024 };
const BRIGHT_STROKE_MIN_LUMINANCE = 0.8;
const DARK_STROKE_MAX_LUMINANCE = 0.25;
const RGB_CHANNEL_MAX = 255;
const RGB_CHANNEL_COUNT = 3;

function notFoundHeading(page: Page): Locator {
  return page.getByRole("heading", { level: 1, name: NOT_FOUND_HEADING, exact: true });
}

function goBackButton(page: Page): Locator {
  return page.getByRole("button", { name: "Go back", exact: true });
}

function goToDashboardLink(page: Page): Locator {
  return page.getByRole("link", { name: "Go to Dashboard", exact: true });
}

function illustration(page: Page, name: string): Locator {
  return page.locator(`svg[data-slot='illustration'][data-illustration='${name}']`);
}

/** Average stroke brightness of the drawing, from 0 (black) to 1 (white). */
async function readStrokeLuminance(drawing: Locator): Promise<number> {
  const stroke = await drawing.evaluate((node) => getComputedStyle(node).stroke);
  const channels = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(stroke);
  if (!channels) {
    throw new Error(`Cannot read the stroke colour "${stroke}"`);
  }
  const [, red, green, blue] = channels.map(Number);
  return ((red ?? 0) + (green ?? 0) + (blue ?? 0)) / (RGB_CHANNEL_MAX * RGB_CHANNEL_COUNT);
}

async function openUnknownPage(page: Page, path = UNKNOWN_PATH): Promise<void> {
  const response = await page.goto(path);
  expect(response?.status()).toBe(NOT_FOUND_STATUS);
  await expect(notFoundHeading(page)).toBeVisible();
}

async function openMembersFromNavigation(page: Page): Promise<void> {
  await openDashboard(page);
  await mainNavigation(page).getByRole("link", { name: "Members", exact: true }).click();
  await expect(page).toHaveURL(MEMBERS_PATH);
  await expect(page.getByRole("heading", { level: 1, name: "Members" })).toBeVisible();
}

test.describe("not found page as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should show the illustration, a plain message and both actions when a signed in user opens an unknown address", async ({
    page,
  }) => {
    await openUnknownPage(page);

    await expect(page.getByRole("main")).toContainText(NOT_FOUND_MESSAGE);
    await expect(page).toHaveTitle(NOT_FOUND_HEADING);
    const drawing = illustration(page, "not-found");
    await expect(drawing).toBeVisible();
    await expect(drawing).toHaveAttribute("aria-hidden", "true");
    await expect(goBackButton(page)).toBeVisible();
    await expect(goToDashboardLink(page)).toHaveAttribute("href", "/");
    const actionNames = await page.getByRole("main").locator("a, button").allInnerTexts();
    expect(actionNames.map((actionName) => actionName.trim())).toEqual([
      "Go back",
      "Go to Dashboard",
    ]);
    await expect(page.getByText(/404|NEXT_|digest|stack/i)).toHaveCount(0);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test("should show the not found page for an unknown address inside a module", async ({
    page,
  }) => {
    await openUnknownPage(page, UNKNOWN_NESTED_PATH);
    await expect(goToDashboardLink(page)).toBeVisible();
  });

  test("should pass axe and keep the drawing readable when the not found page is light or dark", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openUnknownPage(page);
    await expectNoAxeViolations(page);
    expect(await readStrokeLuminance(illustration(page, "not-found"))).toBeLessThan(
      DARK_STROKE_MAX_LUMINANCE,
    );

    await page.emulateMedia({ colorScheme: "dark" });
    await openUnknownPage(page);
    await expectNoAxeViolations(page);
    expect(await readStrokeLuminance(illustration(page, "not-found"))).toBeGreaterThan(
      BRIGHT_STROKE_MIN_LUMINANCE,
    );
  });

  test("should fit a tablet screen without sideways scrolling when the not found page opens", async ({
    page,
  }) => {
    await page.setViewportSize(TABLET_VIEWPORT);
    await openUnknownPage(page);
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await expectNoAxeViolations(page);
  });

  test("should return to the page the user came from when Go back is pressed", async ({ page }) => {
    await openMembersFromNavigation(page);
    await openUnknownPage(page);

    await goBackButton(page).click();

    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(page.getByRole("heading", { level: 1, name: "Members" })).toBeVisible();
  });

  test("should go back one page only when Go back is double clicked", async ({ page }) => {
    await openMembersFromNavigation(page);
    await openUnknownPage(page);

    await goBackButton(page).dblclick();

    await expect(page.getByRole("heading", { level: 1, name: "Members" })).toBeVisible();
    await expect(page).toHaveURL(MEMBERS_PATH);
  });

  test("should open the Dashboard when Go back is pressed in a tab with no previous page", async ({
    page,
  }) => {
    await openDashboard(page);
    const [freshTab] = await Promise.all([
      page.context().waitForEvent("page"),
      page.evaluate((path) => {
        window.open(path, "_blank");
      }, UNKNOWN_PATH),
    ]);
    await expect(notFoundHeading(freshTab)).toBeVisible();
    expect(await freshTab.evaluate(() => window.history.length)).toBe(1);

    await goBackButton(freshTab).click();

    await expect(freshTab).toHaveURL("/");
    await expect(dashboardHeading(freshTab)).toBeVisible();
  });

  test("should open the Dashboard when Go to Dashboard is pressed", async ({ page }) => {
    await openUnknownPage(page);
    await goToDashboardLink(page).click();
    await expect(page).toHaveURL("/");
    await expect(dashboardHeading(page)).toBeVisible();
  });

  test("should reach both actions with a visible focus ring and open the Dashboard with the keyboard only", async ({
    page,
  }) => {
    await openUnknownPage(page);

    await tabUntilFocused(page, goBackButton(page));
    expect(await readFocusRing(goBackButton(page))).not.toBe("none");
    await page.keyboard.press("Tab");
    await expect(goToDashboardLink(page)).toBeFocused();
    expect(await readFocusRing(goToDashboardLink(page))).not.toBe("none");

    await page.keyboard.press("Enter");
    await expect(dashboardHeading(page)).toBeVisible();
  });
});

test.describe("not found page when signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("should send the visitor to sign in, not reveal the page, when they open an unknown address", async ({
    page,
  }) => {
    await page.goto(UNKNOWN_PATH);
    await expect(page).toHaveURL("/login");
    await expect(page.getByRole("heading", { level: 1, name: /Sign in/ })).toBeVisible();
    await expect(goToDashboardLink(page)).toHaveCount(0);
    await expect(mainNavigation(page)).toHaveCount(0);
  });
});

test.describe("Dashboard name and empty states as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should name the landing page Dashboard in the tab title, heading and navigation, never Overview", async ({
    page,
  }) => {
    await openDashboard(page);
    await expect(page).toHaveTitle(DASHBOARD_NAME);
    await expect(
      mainNavigation(page).getByRole("link", { name: DASHBOARD_NAME, exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("Overview", { exact: true })).toHaveCount(0);
  });

  test("should keep the overview cards' empty notes compact and without a drawing", async ({
    page,
  }) => {
    await openDashboard(page);
    await expect(page.locator("main svg[data-slot='illustration']")).toHaveCount(0);
  });

  test("should show a bordered card with the empty drawing and a way out when no member matches", async ({
    page,
  }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto(NO_MATCH_MEMBERS_PATH);
      const emptyState = page.locator("[data-slot='empty-state']");
      await expect(emptyState).toContainText("No members match your search and filters.");
      const drawing = emptyState.locator("svg[data-illustration='empty']");
      await expect(drawing).toBeVisible();
      await expect(drawing).toHaveAttribute("aria-hidden", "true");
      await expect(
        emptyState.getByRole("link", { name: "Clear search and filters" }),
      ).toBeVisible();
      expect(await emptyState.evaluate((node) => getComputedStyle(node).borderTopStyle)).toBe(
        "solid",
      );
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await expectNoAxeViolations(page);
    }
  });
});

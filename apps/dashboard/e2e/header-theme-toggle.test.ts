import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  expectNoAxeViolations,
  isMobileProject,
  OVERVIEW_HEADING,
  sidebar,
} from "./support/overview-page";
import { authStatePath, SEED_STAFF } from "./support/seed-staff";
import { signInAs } from "./support/sign-in";
import { signInAsSuperAdmin } from "./support/staff-admin";
import {
  DARK_SURFACE_MAX_LUMINANCE,
  hasDarkThemeClass,
  readBackgroundLuminance,
  readDarkClassAtFirstBody,
  recordDarkClassAtFirstBody,
} from "./support/theme";

// 1rem: the gap between the sidebar (or the phone screen edge) and the page, written out on purpose.
const PAGE_INSET_PIXELS = 16;
const LAYOUT_TOLERANCE_DIGITS = 0;
const THEME_TOGGLE_NAME = "Use dark theme";
const HOME_LINK_NAME = "Living Spring Baptist Church home";
const SECRETARY = SEED_STAFF.secretary;
const SECRETARY_ROLE_LABEL = "Secretary";
const ACCOUNT_SECURITY_PATH = "/account/security";

// The staff page is long enough to scroll on every viewport; only a super admin can open it.
const LONG_PAGE_PATH = "/settings/staff";
const LONG_PAGE_HEADING = "Staff";
const SUPER_ADMIN_TIMEOUT_MILLISECONDS = 120_000;
// More presses than it takes to walk back up from the bottom of the staff page to the header.
const MAX_SHIFT_TAB_PRESSES = 60;
// Short enough that the overview scrolls on every project, so the skip link has to move the page.
const SHORT_VIEWPORT_HEIGHT = 400;
// Sub-pixel rounding between the header edge and a focused element's top.
const EDGE_TOLERANCE_PIXELS = 1;

type FocusedPosition = {
  readonly top: number;
  readonly isInMain: boolean;
};

function banner(page: Page): Locator {
  return page.getByRole("banner");
}

function themeToggle(page: Page): Locator {
  return banner(page).getByRole("button", { name: THEME_TOGGLE_NAME });
}

async function openOverview(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: OVERVIEW_HEADING })).toBeVisible();
}

async function readLeftEdge(target: Locator): Promise<number> {
  const box = await target.boundingBox();
  if (!box) {
    throw new Error("The element has no layout box");
  }
  return box.x;
}

/** Where page content starts: 1rem right of the sidebar on desktop, 1rem from the edge on phones. */
async function readExpectedContentLeft(page: Page, isMobile: boolean): Promise<number> {
  if (isMobile) {
    return PAGE_INSET_PIXELS;
  }
  const sidebarBox = await sidebar(page).boundingBox();
  return (sidebarBox?.x ?? 0) + (sidebarBox?.width ?? 0) + PAGE_INSET_PIXELS;
}

async function readScrollTop(page: Page): Promise<number> {
  return page.evaluate(() => window.scrollY);
}

async function readHeaderBottom(page: Page): Promise<number> {
  const headerBox = await banner(page).boundingBox();
  return (headerBox?.y ?? 0) + (headerBox?.height ?? 0);
}

async function readFocusedPosition(page: Page): Promise<FocusedPosition> {
  return page.evaluate(() => {
    const focused = document.activeElement;
    const main = document.getElementById("main-content");
    return {
      top: focused?.getBoundingClientRect().top ?? 0,
      isInMain: focused !== null && main !== null && main.contains(focused),
    };
  });
}

/** From the last visible control on the page, Shift+Tab up through the main content. */
async function expectFocusBelowHeaderWhileTabbingUp(
  page: Page,
  headerBottom: number,
): Promise<void> {
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  const lastControl = page
    .locator("#main-content")
    .locator("button:visible, a:visible, input:visible")
    .last();
  await lastControl.focus();
  await expect(lastControl).toBeFocused();
  let checkedCount = 0;
  for (let press = 0; press < MAX_SHIFT_TAB_PRESSES; press += 1) {
    await page.keyboard.press("Shift+Tab");
    const focused = await readFocusedPosition(page);
    if (!focused.isInMain) {
      break;
    }
    expect(focused.top).toBeGreaterThanOrEqual(headerBottom - EDGE_TOLERANCE_PIXELS);
    checkedCount += 1;
  }
  expect(checkedCount).toBeGreaterThan(1);
}

async function readControlNames(page: Page): Promise<string[]> {
  return banner(page)
    .locator("a, button")
    .evaluateAll((controls) =>
      controls.map(
        (control) => control.getAttribute("aria-label") ?? control.getAttribute("href") ?? "",
      ),
    );
}

test.describe("navy header and page inset as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should show a sticky navy header across the content area with the controls in order", async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openOverview(page);
    const header = banner(page);
    expect(await readBackgroundLuminance(header)).toBeLessThan(DARK_SURFACE_MAX_LUMINANCE);
    expect(await header.evaluate((node) => getComputedStyle(node).position)).toBe("sticky");
    const headerBox = await header.boundingBox();
    const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
    const contentStart = isMobileProject(testInfo)
      ? 0
      : (await readExpectedContentLeft(page, false)) - PAGE_INSET_PIXELS;
    expect(headerBox?.x).toBeCloseTo(contentStart, LAYOUT_TOLERANCE_DIGITS);
    expect((headerBox?.x ?? 0) + (headerBox?.width ?? 0)).toBeCloseTo(
      viewportWidth,
      LAYOUT_TOLERANCE_DIGITS,
    );
    expect(await readControlNames(page)).toEqual([
      HOME_LINK_NAME,
      THEME_TOGGLE_NAME,
      "Notifications",
      ACCOUNT_SECURITY_PATH,
    ]);
  });

  test("should show the name and role beside the avatar on desktop and only the avatar on phones", async ({
    page,
  }, testInfo) => {
    await openOverview(page);
    const accountLink = banner(page).getByRole("link", { name: /Account security/ });
    await expect(accountLink).toHaveAttribute("href", ACCOUNT_SECURITY_PATH);
    const staffName = accountLink.getByText(SECRETARY.fullName, { exact: true });
    const roleLabel = accountLink.getByText(SECRETARY_ROLE_LABEL, { exact: true });
    if (isMobileProject(testInfo)) {
      await expect(staffName).toBeHidden();
      await expect(roleLabel).toBeHidden();
      await expect(page.getByRole("link", { name: HOME_LINK_NAME })).toBeVisible();
    } else {
      await expect(staffName).toBeVisible();
      await expect(roleLabel).toBeVisible();
      await expect(accountLink).toHaveAccessibleName(
        `${SECRETARY.fullName} ${SECRETARY_ROLE_LABEL} Account security`,
      );
    }
  });

  test("should start the page and header content 1rem from the sidebar or screen edge, left aligned", async ({
    page,
  }, testInfo) => {
    await openOverview(page);
    const expectedLeft = await readExpectedContentLeft(page, isMobileProject(testInfo));
    const heading = page.getByRole("heading", { level: 1, name: OVERVIEW_HEADING });
    expect(await readLeftEdge(heading)).toBeCloseTo(expectedLeft, LAYOUT_TOLERANCE_DIGITS);
    const firstHeaderItem = banner(page).locator(":scope > :visible").first();
    expect(await readLeftEdge(firstHeaderItem)).toBeCloseTo(expectedLeft, LAYOUT_TOLERANCE_DIGITS);
  });
});

test.describe("theme toggle as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should switch to dark at once, keep it after a reload with no light flash, and switch back", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openOverview(page);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "false");
    await themeToggle(page).click();
    expect(await hasDarkThemeClass(page)).toBe(true);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "true");
    expect(await readBackgroundLuminance(page.locator("body"))).toBeLessThan(
      DARK_SURFACE_MAX_LUMINANCE,
    );
    await expectNoAxeViolations(page);
    await recordDarkClassAtFirstBody(page);
    await page.reload();
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "true");
    expect(await readDarkClassAtFirstBody(page)).toBe("true");
    await themeToggle(page).click();
    expect(await hasDarkThemeClass(page)).toBe(false);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "false");
    await expectNoAxeViolations(page);
  });

  test("should keep a light choice after a reload even when the device prefers dark", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openOverview(page);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "true");
    await themeToggle(page).focus();
    await page.keyboard.press("Enter");
    expect(await hasDarkThemeClass(page)).toBe(false);
    await recordDarkClassAtFirstBody(page);
    await page.reload();
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "false");
    expect(await readDarkClassAtFirstBody(page)).toBe("false");
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    expect(await hasDarkThemeClass(page)).toBe(false);
  });

  test("should follow the device setting until a theme is chosen", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openOverview(page);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "true");
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(() => hasDarkThemeClass(page)).toBe(false);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "false");
  });
});

test.describe("theme choice across sign-ins", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should keep the chosen theme on the login page and after signing in again", async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openOverview(page);
    await themeToggle(page).click();
    await context.clearCookies();
    await recordDarkClassAtFirstBody(page);
    await page.goto("/login");
    expect(await readDarkClassAtFirstBody(page)).toBe("true");
    await signInAs(page, "secretary");
    expect(await hasDarkThemeClass(page)).toBe(true);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("sticky header and the skip link as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should land the skip link target with its heading below the header", async ({ page }) => {
    const viewport = page.viewportSize();
    await page.setViewportSize({ width: viewport?.width ?? 0, height: SHORT_VIEWPORT_HEIGHT });
    await openOverview(page);
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    const headerBottom = await readHeaderBottom(page);
    const scrollBeforeSkip = await readScrollTop(page);
    expect(scrollBeforeSkip).toBeGreaterThan(0);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
    expect(await readScrollTop(page)).toBeLessThan(scrollBeforeSkip);
    const headingBox = await page
      .getByRole("heading", { level: 1, name: OVERVIEW_HEADING })
      .boundingBox();
    expect(headingBox?.y ?? 0).toBeGreaterThanOrEqual(headerBottom - EDGE_TOLERANCE_PIXELS);
  });
});

test.describe("sticky header and keyboard focus as the super admin", () => {
  test("should keep every focused element below the header when tabbing back up a long page", async ({
    page,
  }, testInfo) => {
    // Each super admin sign-in resets their two-factor, so one project only keeps sign-ins apart.
    test.skip(
      !isMobileProject(testInfo),
      "Runs once, at 375px, where the sticky header matters most",
    );
    test.setTimeout(SUPER_ADMIN_TIMEOUT_MILLISECONDS);
    await signInAsSuperAdmin(page);
    await page.goto(LONG_PAGE_PATH);
    await expect(page.getByRole("heading", { level: 1, name: LONG_PAGE_HEADING })).toBeVisible();
    await expectFocusBelowHeaderWhileTabbingUp(page, await readHeaderBottom(page));
  });
});

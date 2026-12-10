import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  expectNoAxeViolations,
  hasHorizontalOverflow,
  isMobileProject,
  OVERVIEW_HEADING,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { querySql, signInAsSuperAdmin } from "./support/staff-admin";
import {
  hasDarkThemeClass,
  readDarkClassAtFirstBody,
  recordDarkClassAtFirstBody,
} from "./support/theme";

// LBC-60 QA: the theme toggle and navy header under conditions the main spec does not reach.
// The storage key is written out so the test does not reuse app code.
const THEME_STORAGE_KEY = "lbc-dashboard-theme";
const THEME_TOGGLE_NAME = "Use dark theme";
const ACCOUNT_SECURITY_PATH = "/account/security";
const STAFF_PATH = "/settings/staff";
const STAFF_HEADING = "Staff";
const SUPER_ADMIN_TIMEOUT_MILLISECONDS = 180_000;
const SHORT_VIEWPORT_HEIGHT = 400;
const MAX_SHIFT_TAB_PRESSES = 60;
const EDGE_TOLERANCE_PIXELS = 1;

// Fake, long, with diacritics, an apostrophe and hyphens. Restored to the seed name afterwards.
const USHER_ID = "10000000-0000-4000-8000-000000000005";
const USHER_SEED_NAME = "Demo Usher";
const LONG_FAKE_NAME =
  "Nana Akosua Ɔfosuhene-Ankrah O'Neill Adjei-Boateng Kwarteng Asantewaa Éloïse";
const EXTRA_USHER_ROLES = ["secretary", "content_editor", "department_head"] as const;
const SEED_DEPARTMENT_ID = "20000000-0000-4000-8000-000000000001";
const TABLET_WIDTH = 768;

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

function collectPageErrors(page: Page): string[] {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  return pageErrors;
}

/** Makes every localStorage access throw, as strict privacy settings do. */
async function blockLocalStorage(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
  });
}

async function readRightEdge(target: Locator): Promise<number> {
  const box = await target.boundingBox();
  return (box?.x ?? 0) + (box?.width ?? 0);
}

async function isTruncated(target: Locator): Promise<boolean> {
  return target.evaluate((element) => element.scrollWidth > element.clientWidth);
}

test.describe("theme toggle across two tabs as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should switch the other open tab when the theme is chosen in one tab", async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openOverview(page);
    const secondTab = await context.newPage();
    await secondTab.emulateMedia({ colorScheme: "light" });
    await openOverview(secondTab);

    await themeToggle(page).click();
    await expect.poll(() => hasDarkThemeClass(secondTab)).toBe(true);
    await expect(themeToggle(secondTab)).toHaveAttribute("aria-pressed", "true");

    await themeToggle(secondTab).click();
    await expect.poll(() => hasDarkThemeClass(page)).toBe(false);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("should return the other tab to the device setting when the stored choice is cleared", async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openOverview(page);
    await themeToggle(page).click();
    expect(await hasDarkThemeClass(page)).toBe(false);
    const secondTab = await context.newPage();
    await secondTab.emulateMedia({ colorScheme: "dark" });
    await openOverview(secondTab);
    expect(await hasDarkThemeClass(secondTab)).toBe(false);

    await page.evaluate((storageKey) => {
      window.localStorage.removeItem(storageKey);
    }, THEME_STORAGE_KEY);

    await expect.poll(() => hasDarkThemeClass(secondTab)).toBe(true);
  });
});

test.describe("theme toggle with blocked storage as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should still switch and keep the choice over the device setting when localStorage throws", async ({
    page,
  }) => {
    const pageErrors = collectPageErrors(page);
    await blockLocalStorage(page);
    await page.emulateMedia({ colorScheme: "light" });
    await openOverview(page);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "false");

    await themeToggle(page).click();
    expect(await hasDarkThemeClass(page)).toBe(true);
    await expect(themeToggle(page)).toHaveAttribute("aria-pressed", "true");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.emulateMedia({ colorScheme: "light" });
    expect(await hasDarkThemeClass(page)).toBe(true);

    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: OVERVIEW_HEADING })).toBeVisible();
    expect(await hasDarkThemeClass(page)).toBe(false);
    expect(pageErrors).toEqual([]);
  });
});

test.describe("theme on the login page before sign-in", () => {
  test("should paint a stored dark choice from the first frame on a light device and stay axe clean", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/login");
    await page.evaluate((storageKey) => {
      window.localStorage.setItem(storageKey, "dark");
    }, THEME_STORAGE_KEY);
    await recordDarkClassAtFirstBody(page);
    await page.reload();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(await readDarkClassAtFirstBody(page)).toBe("true");
    await expectNoAxeViolations(page);
  });

  test("should paint a stored light choice from the first frame on a dark device", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/login");
    await page.evaluate((storageKey) => {
      window.localStorage.setItem(storageKey, "light");
    }, THEME_STORAGE_KEY);
    await recordDarkClassAtFirstBody(page);
    await page.reload();
    expect(await readDarkClassAtFirstBody(page)).toBe("false");
  });

  test("should ignore a stored value that is not a theme and follow the device", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/login");
    await page.evaluate((storageKey) => {
      window.localStorage.setItem(storageKey, "purple");
    }, THEME_STORAGE_KEY);
    await page.reload();
    expect(await hasDarkThemeClass(page)).toBe(true);
  });

  test("should follow the device with no page error when localStorage is blocked", async ({
    page,
  }) => {
    const pageErrors = collectPageErrors(page);
    await blockLocalStorage(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(await hasDarkThemeClass(page)).toBe(true);
    expect(pageErrors).toEqual([]);
  });
});

test.describe("instant theme switch as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should repaint the page in the same frame with no colour transitions when the toggle is pressed", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
    await openOverview(page);
    const switchResult = await page.evaluate((toggleName) => {
      const toggle = document.querySelector<HTMLButtonElement>(`[aria-label="${toggleName}"]`);
      const before = getComputedStyle(document.body).backgroundColor;
      toggle?.click();
      const after = getComputedStyle(document.body).backgroundColor;
      const colourTransitions = document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.transitionProperty)
        .filter((property) => /color|background|border|fill|stroke|shadow/.test(property));
      return { before, after, colourTransitions };
    }, THEME_TOGGLE_NAME);
    expect(switchResult.after).not.toBe(switchResult.before);
    expect(switchResult.colourTransitions).toEqual([]);
  });

  test("should be axe clean in light and dark on the overview and account security", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    for (const path of ["/", ACCOUNT_SECURITY_PATH]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (await hasDarkThemeClass(page)) {
        await themeToggle(page).click();
      }
      await expectNoAxeViolations(page);
      await themeToggle(page).click();
      expect(await hasDarkThemeClass(page)).toBe(true);
      await expectNoAxeViolations(page);
    }
  });
});

test.describe("header with a long name and several roles", () => {
  test.use({ storageState: authStatePath("usher") });

  test.beforeAll(() => {
    const roleRows = EXTRA_USHER_ROLES.map((role) => {
      const departmentId = role === "department_head" ? `'${SEED_DEPARTMENT_ID}'` : "null";
      return `('${USHER_ID}', '${role}', ${departmentId})`;
    }).join(", ");
    querySql(
      `update public.staff set full_name = '${LONG_FAKE_NAME.replaceAll("'", "''")}' where id = '${USHER_ID}';
       insert into public.staff_roles (staff_id, role, department_id) values ${roleRows} on conflict do nothing;`,
    );
  });

  test.afterAll(() => {
    const roleList = EXTRA_USHER_ROLES.map((role) => `'${role}'`).join(", ");
    querySql(
      `update public.staff set full_name = '${USHER_SEED_NAME}' where id = '${USHER_ID}';
       delete from public.staff_roles where staff_id = '${USHER_ID}' and role in (${roleList});`,
    );
  });

  test("should truncate the name and roles and keep every header control on screen", async ({
    page,
  }, testInfo) => {
    await openOverview(page);
    const header = banner(page);
    const accountLink = header.getByRole("link", { name: /Account security/ });
    await expect(accountLink).toHaveAttribute("href", ACCOUNT_SECURITY_PATH);
    await expect(header.getByText(/^Good (morning|afternoon|evening), Nana$/)).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
    const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
    for (const control of [
      themeToggle(page),
      header.getByRole("button", { name: "Notifications" }),
      accountLink,
    ]) {
      await expect(control).toBeVisible();
      expect(await readRightEdge(control)).toBeLessThanOrEqual(
        viewportWidth + EDGE_TOLERANCE_PIXELS,
      );
    }
    if (isMobileProject(testInfo)) {
      await expect(accountLink.getByText(LONG_FAKE_NAME, { exact: true })).toBeHidden();
    } else {
      const nameLine = accountLink.getByText(LONG_FAKE_NAME, { exact: true });
      const roleLine = accountLink.getByText(/Content editor/);
      await expect(nameLine).toBeVisible();
      await expect(roleLine).toBeVisible();
      expect(await isTruncated(nameLine)).toBe(true);
      expect(await isTruncated(roleLine)).toBe(true);
      await expect(accountLink).toHaveAccessibleName(
        new RegExp(`^${LONG_FAKE_NAME} .+ Account security$`),
      );
      await page.setViewportSize({ width: TABLET_WIDTH, height: page.viewportSize()?.height ?? 0 });
      expect(await hasHorizontalOverflow(page)).toBe(false);
      for (const control of [themeToggle(page), accountLink]) {
        await expect(control).toBeVisible();
        expect(await readRightEdge(control)).toBeLessThanOrEqual(
          TABLET_WIDTH + EDGE_TOLERANCE_PIXELS,
        );
      }
    }
    await expectNoAxeViolations(page);
  });
});

async function readFocusedTopInMain(page: Page): Promise<number | null> {
  return page.evaluate(() => {
    const focused = document.activeElement;
    const main = document.getElementById("main-content");
    if (focused === null || main === null || !main.contains(focused)) {
      return null;
    }
    return focused.getBoundingClientRect().top;
  });
}

async function readHeaderBottom(page: Page): Promise<number> {
  const box = await banner(page).boundingBox();
  return (box?.y ?? 0) + (box?.height ?? 0);
}

test.describe("staff settings in light and dark as the super admin", () => {
  test("should be axe clean in both themes and keep focus and the skip link target below the header", async ({
    page,
  }, testInfo) => {
    test.setTimeout(SUPER_ADMIN_TIMEOUT_MILLISECONDS);
    await page.emulateMedia({ colorScheme: "light" });
    await signInAsSuperAdmin(page);
    await page.goto(STAFF_PATH);
    await expect(page.getByRole("heading", { level: 1, name: STAFF_HEADING })).toBeVisible();
    expect(await hasDarkThemeClass(page)).toBe(false);
    await expectNoAxeViolations(page);
    await themeToggle(page).click();
    expect(await hasDarkThemeClass(page)).toBe(true);
    await expectNoAxeViolations(page);
    // The 375px Shift+Tab walk lives in header-theme-toggle.test.ts; this covers the desktop width.
    test.skip(isMobileProject(testInfo), "The desktop walk below complements the 375px one");

    const viewport = page.viewportSize();
    await page.setViewportSize({ width: viewport?.width ?? 0, height: SHORT_VIEWPORT_HEIGHT });
    const headerBottom = await readHeaderBottom(page);
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    const lastControl = page.locator("#main-content").locator("button:visible, a:visible").last();
    await lastControl.focus();
    let checkedCount = 0;
    for (let press = 0; press < MAX_SHIFT_TAB_PRESSES; press += 1) {
      await page.keyboard.press("Shift+Tab");
      const focusedTop = await readFocusedTopInMain(page);
      if (focusedTop === null) {
        break;
      }
      expect(focusedTop).toBeGreaterThanOrEqual(headerBottom - EDGE_TOLERANCE_PIXELS);
      checkedCount += 1;
    }
    expect(checkedCount).toBeGreaterThan(1);

    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: STAFF_HEADING })).toBeVisible();
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
    const headingBox = await page
      .getByRole("heading", { level: 1, name: STAFF_HEADING })
      .boundingBox();
    expect(headingBox?.y ?? 0).toBeGreaterThanOrEqual(headerBottom - EDGE_TOLERANCE_PIXELS);
  });
});

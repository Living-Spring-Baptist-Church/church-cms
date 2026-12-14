import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  DASHBOARD_NAME,
  expectNoAxeViolations,
  GREETING_PATTERN,
  hasHorizontalOverflow,
  isMobileProject,
  mainNavigation,
  moreButton,
  openMoreSheet,
  sidebar,
} from "./support/overview-page";
import { authStatePath, type SeedStaffKey } from "./support/seed-staff";
import { signInAsSuperAdmin } from "./support/staff-admin";

// LBC-52 x LBC-19: staff settings live inside the new shell, and only a super admin can reach them.
const STAFF_PATH = "/settings/staff";
const SETTINGS_LABEL = "Settings";
const STAFF_HEADING = "Staff";
const SUPER_ADMIN_TIMEOUT_MILLISECONDS = 120_000;
// The global reduced motion rule shortens every transition to 0.01ms.
const REDUCED_TRANSITION_SECONDS = 0.0001;

function settingsLink(container: Locator): Locator {
  return container.getByRole("link", { name: SETTINGS_LABEL, exact: true });
}

async function expectStaffPageInsideShell(page: Page): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`${STAFF_PATH}$`));
  await expect(page.getByRole("heading", { level: 1, name: STAFF_HEADING })).toBeVisible();
  await expect(page.getByRole("banner").getByText(GREETING_PATTERN)).toBeVisible();
  await expect(mainNavigation(page)).toBeVisible();
}

/** Longest transition duration in seconds, read from the computed style of `target`. */
async function readLongestTransitionSeconds(target: Locator): Promise<number> {
  return target.evaluate((element) => {
    const durations = getComputedStyle(element).transitionDuration.split(",");
    return Math.max(
      ...durations.map((duration) => {
        const trimmed = duration.trim();
        return trimmed.endsWith("ms")
          ? Number.parseFloat(trimmed) / 1000
          : Number.parseFloat(trimmed);
      }),
    );
  });
}

test.describe("staff settings in the shell as the super admin", () => {
  test("should list Settings in the sidebar and open staff settings as the current page when the super admin follows it on desktop", async ({
    page,
  }, testInfo) => {
    test.skip(isMobileProject(testInfo), "The sidebar shows from the md breakpoint");
    test.setTimeout(SUPER_ADMIN_TIMEOUT_MILLISECONDS);
    await signInAsSuperAdmin(page);

    const link = settingsLink(mainNavigation(page));
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", STAFF_PATH);
    await expect(link).not.toHaveAttribute("aria-current", "page");

    await link.click();
    await expectStaffPageInsideShell(page);
    await expect(sidebar(page)).toBeVisible();
    await expect(settingsLink(mainNavigation(page))).toHaveAttribute("aria-current", "page");
    await expect(
      mainNavigation(page).getByRole("link", { name: DASHBOARD_NAME, exact: true }),
    ).not.toHaveAttribute("aria-current", "page");
    await expect(mainNavigation(page).locator('[aria-current="page"]')).toHaveCount(1);
    await expectNoAxeViolations(page);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test("should offer Settings in the More sheet, close it and open staff settings when the super admin taps it at 375px", async ({
    page,
  }, testInfo) => {
    test.skip(!isMobileProject(testInfo), "The tab bar and More sheet only exist below md");
    test.setTimeout(SUPER_ADMIN_TIMEOUT_MILLISECONDS);
    await signInAsSuperAdmin(page);

    await expect(sidebar(page)).toBeHidden();
    await expect(settingsLink(mainNavigation(page))).toHaveCount(0);
    const sheet = await openMoreSheet(page);
    const link = settingsLink(sheet.getByRole("navigation", { name: "More modules" }));
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", STAFF_PATH);

    await link.click();
    await expect(sheet).toBeHidden();
    await expect(moreButton(page)).toHaveAttribute("aria-expanded", "false");
    await expectStaffPageInsideShell(page);
    await expectNoAxeViolations(page);
    expect(await hasHorizontalOverflow(page)).toBe(false);

    const reopenedSheet = await openMoreSheet(page);
    await expect(settingsLink(reopenedSheet)).toHaveAttribute("aria-current", "page");
    await expectNoAxeViolations(page);
    await page.keyboard.press("Escape");
    await expect(reopenedSheet).toBeHidden();
    await expect(moreButton(page)).toBeFocused();
  });

  test("should keep the staff list clear of the tab bar when the super admin scrolls to the bottom at 375px", async ({
    page,
  }, testInfo) => {
    test.skip(!isMobileProject(testInfo), "The tab bar only exists below md");
    test.setTimeout(SUPER_ADMIN_TIMEOUT_MILLISECONDS);
    await signInAsSuperAdmin(page);
    await page.goto(STAFF_PATH);
    await expect(page.getByRole("heading", { level: 1, name: STAFF_HEADING })).toBeVisible();
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    const lastCard = page.getByRole("article").last();
    const cardBox = await lastCard.boundingBox();
    const tabBarBox = await mainNavigation(page).boundingBox();
    expect(cardBox).not.toBeNull();
    expect(tabBarBox).not.toBeNull();
    expect((cardBox?.y ?? 0) + (cardBox?.height ?? 0)).toBeLessThanOrEqual(tabBarBox?.y ?? 0);
  });
});

// The shell must not offer Settings to anyone else, and the page must stay closed to them.
for (const staffKey of [
  "treasurer",
  "departmentHead",
  "contentEditor",
] as const satisfies readonly SeedStaffKey[]) {
  test.describe(`staff settings as ${staffKey}`, () => {
    test.use({ storageState: authStatePath(staffKey) });

    test(`should offer no Settings link and show the not found page when the ${staffKey} opens /settings/staff`, async ({
      page,
    }, testInfo) => {
      await page.goto("/");
      await expect(settingsLink(mainNavigation(page))).toHaveCount(0);
      if (isMobileProject(testInfo)) {
        await expect(settingsLink(await openMoreSheet(page))).toHaveCount(0);
      }
      await page.goto(STAFF_PATH);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Send invite" })).toHaveCount(0);
      await expect(page.getByText("super-admin@demo.church")).toHaveCount(0);
    });
  });
}

test.describe("motion preferences on the More sheet", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should slide the More sheet in when the device allows motion", async ({
    page,
  }, testInfo) => {
    test.skip(!isMobileProject(testInfo), "The More sheet only exists below md");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const sheet = await openMoreSheet(page);
    const sheetElement = await sheet.elementHandle();
    expect(await readLongestTransitionSeconds(sheet)).toBeGreaterThan(REDUCED_TRANSITION_SECONDS);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect
      .poll(() => sheetElement.evaluate((dialog) => getComputedStyle(dialog).translate))
      .not.toBe("none");
  });

  test("should open and close the More sheet without sliding when the device prefers reduced motion", async ({
    page,
  }, testInfo) => {
    test.skip(!isMobileProject(testInfo), "The More sheet only exists below md");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const sheet = await openMoreSheet(page);
    const sheetElement = await sheet.elementHandle();
    expect(await readLongestTransitionSeconds(sheet)).toBeLessThanOrEqual(
      REDUCED_TRANSITION_SECONDS,
    );
    expect(await readLongestTransitionSeconds(moreButton(page))).toBeLessThanOrEqual(
      REDUCED_TRANSITION_SECONDS,
    );
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect
      .poll(() => sheetElement.evaluate((dialog) => getComputedStyle(dialog).translate))
      .toBe("none");
  });

  test("should drop the press transition on buttons when the device prefers reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/account/security");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const buttons = page.locator("main button:not([disabled]), header button:not([disabled])");
    const buttonCount = await buttons.count();
    expect(buttonCount).toBeGreaterThan(0);
    for (let buttonIndex = 0; buttonIndex < buttonCount; buttonIndex += 1) {
      expect(await readLongestTransitionSeconds(buttons.nth(buttonIndex))).toBeLessThanOrEqual(
        REDUCED_TRANSITION_SECONDS,
      );
    }
  });
});

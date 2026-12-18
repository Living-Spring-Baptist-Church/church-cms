import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";

import { ALL_CARDS, ALL_QUICK_ACTIONS, DASHBOARD_NAME } from "./role-expectations";

export { DASHBOARD_NAME };

// The church profile name from supabase/seed.sql (LBC-23 shows it in the shell).
export const CHURCH_NAME = "Living Spring Baptist Church (Demo)";
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const MOBILE_PROJECT_NAME = "mobile-375";
const NOT_AVAILABLE_NOTE = "Not available yet";
// More than one full pass of the busiest page: /members has about 20 stops before its last page link.
const MAX_TAB_PRESSES = 30;
export const GREETING_PATTERN = /^Good (morning|afternoon|evening), \S+$/;

export function isMobileProject(testInfo: TestInfo): boolean {
  return testInfo.project.name === MOBILE_PROJECT_NAME;
}

/** The Dashboard's level one heading. Exact, so the login heading "...staff dashboard" never matches. */
export function dashboardHeading(page: Page): Locator {
  return page.getByRole("heading", { level: 1, name: DASHBOARD_NAME, exact: true });
}

export async function openDashboard(page: Page): Promise<void> {
  await page.goto("/");
  await expect(dashboardHeading(page)).toBeVisible();
}

/** The visible main navigation: the sidebar from tablet width, the bottom tab bar on phones. */
export function mainNavigation(page: Page): Locator {
  return page.getByRole("navigation", { name: "Main" });
}

export function sidebar(page: Page): Locator {
  return page.getByRole("complementary", { name: "Sidebar" });
}

export function moreButton(page: Page): Locator {
  return mainNavigation(page).getByRole("button", { name: "More" });
}

/** Opens the phone More sheet and returns it once it is open. */
export async function openMoreSheet(page: Page): Promise<Locator> {
  await moreButton(page).click();
  const sheet = page.getByRole("dialog", { name: "More" });
  await expect(sheet).toBeVisible();
  return sheet;
}

/** Where sign out lives: the sidebar on desktop, the More sheet (opened here) on phones. */
export async function revealSignOutArea(page: Page, testInfo: TestInfo): Promise<Locator> {
  return isMobileProject(testInfo) ? openMoreSheet(page) : sidebar(page);
}

/** The module names in one list, without the "Not available yet" note. */
async function readModuleNames(list: Locator): Promise<string[]> {
  const itemTexts = await list.locator(":scope > li").allInnerTexts();
  return itemTexts.map((itemText) => itemText.replace(NOT_AVAILABLE_NOTE, "").trim());
}

/**
 * Every module the signed-in role can see, in menu order. On phones that is the tab bar (without
 * the More button) followed by the modules in the More sheet, which is closed again afterwards.
 */
export async function readRoleModules(page: Page, testInfo: TestInfo): Promise<string[]> {
  const primaryModules = await readModuleNames(mainNavigation(page).locator("ul"));
  if (!isMobileProject(testInfo)) {
    return primaryModules;
  }
  const sheet = await openMoreSheet(page);
  const moreModules = sheet.getByRole("navigation", { name: "More modules" });
  const overflowModules =
    (await moreModules.count()) > 0 ? await readModuleNames(moreModules.locator("ul")) : [];
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  return [...primaryModules.filter((moduleName) => moduleName !== "More"), ...overflowModules];
}

export async function readVisibleCardTitles(page: Page): Promise<string[]> {
  const headings = await page.getByRole("heading", { level: 2 }).allInnerTexts();
  return headings.filter((heading) => (ALL_CARDS as readonly string[]).includes(heading));
}

/** The quick actions in menu order: built ones are links or dialog buttons, unbuilt ones disabled buttons. */
export async function readVisibleQuickActions(page: Page): Promise<string[]> {
  const labels = await page
    .getByRole("region", { name: "Quick actions" })
    .locator(":is(a, button)")
    .allInnerTexts();
  return labels
    .map((label) => label.trim())
    .filter((label) => (ALL_QUICK_ACTIONS as readonly string[]).includes(label));
}

/** Runs axe for WCAG 2.1 AA and fails with the rule ids and targets when anything is found. */
export async function expectNoAxeViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = results.violations.map((violation) => ({
    rule: violation.id,
    targets: violation.nodes.map((node) => node.target.join(" ")),
  }));
  expect(summary).toEqual([]);
}

/** True when nothing on the page is wider than the viewport (no sideways scroll on a phone). */
export async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

/** Presses Tab like a keyboard user until `target` has focus, then asserts it does. */
export async function tabUntilFocused(page: Page, target: Locator): Promise<void> {
  for (let tabPress = 0; tabPress < MAX_TAB_PRESSES; tabPress += 1) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element === document.activeElement)) {
      break;
    }
  }
  await expect(target).toBeFocused();
}

/** The focus ring is a box shadow (Tailwind ring utilities); "none" means no visible focus. */
export async function readFocusRing(target: Locator): Promise<string> {
  return target.evaluate((element) => getComputedStyle(element).boxShadow);
}

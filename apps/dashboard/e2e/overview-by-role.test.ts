import { expect, test } from "@playwright/test";

import {
  CHURCH_NAME,
  DASHBOARD_NAME,
  dashboardHeading,
  expectNoAxeViolations,
  GREETING_PATTERN,
  hasHorizontalOverflow,
  isMobileProject,
  mainNavigation,
  openMoreSheet,
  readRoleModules,
  readVisibleCardTitles,
  readVisibleQuickActions,
  revealSignOutArea,
  sidebar,
} from "./support/overview-page";
import { ROLE_EXPECTATIONS, UNBUILT_QUICK_ACTIONS } from "./support/role-expectations";
import { authStatePath, SEED_STAFF, SEED_STAFF_KEYS } from "./support/seed-staff";

for (const staffKey of SEED_STAFF_KEYS) {
  const expectation = ROLE_EXPECTATIONS[staffKey];
  const staff = SEED_STAFF[staffKey];

  test.describe(`overview as ${staffKey}`, () => {
    test.use({ storageState: authStatePath(staffKey) });

    test.beforeEach(async ({ page }) => {
      await page.goto("/");
      await expect(dashboardHeading(page)).toBeVisible();
    });

    test("should greet the user, show their role and offer notifications as not available yet when the overview loads", async ({
      page,
    }, testInfo) => {
      const banner = page.getByRole("banner");
      await expect(banner.getByText(GREETING_PATTERN)).toBeVisible();
      const roleLabel = banner.getByText(expectation.roleLabel, { exact: true });
      await (isMobileProject(testInfo)
        ? expect(roleLabel).toBeHidden()
        : expect(roleLabel).toBeVisible());
      const notifications = banner.getByRole("button", { name: "Notifications" });
      await expect(notifications).toBeDisabled();
      await expect(notifications).toHaveAccessibleDescription("Not available yet");
      await expect(banner.getByRole("link", { name: "Account security" })).toHaveAttribute(
        "href",
        "/account/security",
      );
    });

    test("should show the church name and sign out, with account security only in the header, when the overview loads", async ({
      page,
    }, testInfo) => {
      if (isMobileProject(testInfo)) {
        await expect(page.getByRole("link", { name: `${CHURCH_NAME} home` })).toBeVisible();
      } else {
        await expect(sidebar(page).getByText(CHURCH_NAME, { exact: true })).toBeVisible();
      }
      const signOutArea = await revealSignOutArea(page, testInfo);
      await expect(signOutArea.getByRole("button", { name: "Sign out" })).toBeVisible();
      await expect(signOutArea.getByRole("link", { name: /Account security/ })).toHaveCount(0);
      await expect(signOutArea.getByRole("link", { name: new RegExp(staff.fullName) })).toHaveCount(
        0,
      );
    });

    test("should show the role in the roles card when the overview loads", async ({ page }) => {
      await expect(
        page.getByRole("listitem").filter({ hasText: expectation.roleLabel }),
      ).toBeVisible();
    });

    test("should list only the modules the role may use when the navigation is read", async ({
      page,
    }, testInfo) => {
      expect(await readRoleModules(page, testInfo)).toEqual(expectation.modules);
      await expect(
        mainNavigation(page).getByRole("link", { name: DASHBOARD_NAME, exact: true }),
      ).toHaveAttribute("aria-current", "page");
      await expect(mainNavigation(page).getByRole("link", { name: /Groups/ })).toHaveCount(0);
    });

    test("should show only the role's cards and never a giving figure when the overview loads", async ({
      page,
    }) => {
      expect(await readVisibleCardTitles(page)).toEqual(expectation.cards);
      await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
      await expect(page.getByText(/giving/i)).toHaveCount(0);
      await expect(page.getByText(/GH₵|GHS|cedi/i)).toHaveCount(0);
      if (expectation.cards.length === 0 && expectation.memberStatistics === null) {
        await expect(page.getByText("No figures are shown for your roles yet.")).toBeVisible();
      }
    });

    test("should offer only the role's quick actions when the overview loads", async ({ page }) => {
      expect(await readVisibleQuickActions(page)).toEqual(expectation.quickActions);
      const quickActionsHeading = page.getByRole("heading", { level: 2, name: "Quick actions" });
      if (expectation.quickActions.length === 0) {
        await expect(quickActionsHeading).toHaveCount(0);
        return;
      }
      await expect(quickActionsHeading).toBeVisible();
      const unbuiltActions = expectation.quickActions.filter((actionLabel) =>
        UNBUILT_QUICK_ACTIONS.includes(actionLabel),
      );
      for (const actionLabel of unbuiltActions) {
        const action = page.getByRole("button", { name: actionLabel });
        await expect(action).toBeDisabled();
        await expect(action).toHaveAccessibleDescription("Not available yet");
      }
    });

    test("should have no axe violations when the overview loads", async ({ page }, testInfo) => {
      await expectNoAxeViolations(page);
      if (isMobileProject(testInfo)) {
        await openMoreSheet(page);
        await expectNoAxeViolations(page);
      }
    });

    test("should not scroll sideways when the overview loads", async ({ page }) => {
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  });
}

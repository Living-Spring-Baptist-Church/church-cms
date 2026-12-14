import { expect, test } from "@playwright/test";

import { isMobileProject, OVERVIEW_HEADING, revealSignOutArea } from "./support/overview-page";
import { authStatePath, LOCAL_DEV_PASSWORD, SEED_STAFF } from "./support/seed-staff";
import { signInWithPassword } from "./support/staff-admin";

// LBC-60 follow-up: account security is reached from the header only. The sidebar and the
// More sheet keep sign out and nothing else about the account.
const ACCOUNT_SECURITY_PATH = "/account/security";
const ACCOUNT_SECURITY_HEADING = "Account security";

test.describe("account security from the header", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should keep account security out of the sidebar and More sheet and open it from the header", async ({
    page,
  }, testInfo) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: OVERVIEW_HEADING })).toBeVisible();

    const signOutArea = await revealSignOutArea(page, testInfo);
    await expect(signOutArea.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expect(signOutArea.getByRole("link", { name: /Account security/ })).toHaveCount(0);
    await expect(
      signOutArea.locator(`a[href="${ACCOUNT_SECURITY_PATH}"]`),
      "No link to account security outside the header",
    ).toHaveCount(0);
    if (isMobileProject(testInfo)) {
      // Close the More sheet so the header link underneath it can be clicked.
      await page.keyboard.press("Escape");
      await expect(signOutArea).toBeHidden();
    }

    const headerLink = page.getByRole("banner").getByRole("link", { name: /Account security/ });
    await expect(headerLink).toBeVisible();
    await headerLink.click();
    await expect(page).toHaveURL(new RegExp(`${ACCOUNT_SECURITY_PATH}$`));
    await expect(
      page.getByRole("heading", { level: 1, name: ACCOUNT_SECURITY_HEADING }),
    ).toBeVisible();
  });
});

test.describe("sign out from the sidebar or More sheet", () => {
  // A fresh session, so signing out never revokes the shared secretary session other specs use.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("should sign out and land on the login page", async ({ page }, testInfo) => {
    await page.goto("/login");
    await signInWithPassword(page, { ...SEED_STAFF.secretary, password: LOCAL_DEV_PASSWORD });

    const signOutArea = await revealSignOutArea(page, testInfo);
    await signOutArea.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });
});

import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

import {
  expectNoAxeViolations,
  hasHorizontalOverflow,
  isMobileProject,
  sidebar,
  CHURCH_NAME,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { querySql, signInAsSuperAdmin } from "./support/staff-admin";

// LBC-23: the super admin edits the church profile; the shell shows the new name and logo.
const CHURCH_SETTINGS_PATH = "/settings/church";
const RENAMED_CHURCH = "Living Spring Test Chapel";
const SUPER_ADMIN_TIMEOUT_MILLISECONDS = 120_000;
// A 1 by 1 pixel png, well under the 1 MiB limit.
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

/** The database is shared, so every run puts back the seed name and no logo. */
function restoreSeedProfile(): void {
  querySql(
    `update public.settings set church_name = '${CHURCH_NAME}', logo_path = null, time_zone = 'Africa/Accra';`,
  );
}

/** The place the shell shows the church: the sidebar on desktop, the top bar on phones. */
function churchBrandArea(page: Page, testInfo: TestInfo): Locator {
  return isMobileProject(testInfo) ? page.getByRole("banner") : sidebar(page);
}

test.describe("church profile settings as the super admin", () => {
  test.afterEach(() => {
    restoreSeedProfile();
  });

  test("should rename the church, upload a logo and show both in the shell", async ({
    page,
  }, testInfo) => {
    test.setTimeout(SUPER_ADMIN_TIMEOUT_MILLISECONDS);
    restoreSeedProfile();
    await signInAsSuperAdmin(page);
    await page.goto(CHURCH_SETTINGS_PATH);

    await expect(page.getByRole("heading", { level: 1, name: "Church profile" })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Settings sections" }).getByRole("link", {
        name: "Church profile",
      }),
    ).toHaveAttribute("aria-current", "page");
    await expectNoAxeViolations(page);
    expect(await hasHorizontalOverflow(page)).toBe(false);

    await page.getByLabel("Church name").fill(RENAMED_CHURCH);
    await page.getByLabel("Choose a logo image").setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    await expect(page.getByRole("img", { name: "Logo preview" })).toBeVisible();
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(page.getByText("Church profile saved")).toBeVisible();
    const brandArea = churchBrandArea(page, testInfo);
    await expect(brandArea.getByRole("link", { name: `${RENAMED_CHURCH} home` })).toBeVisible();
    await expect(brandArea.locator('img[src*="/church-logo/logo-"]')).toBeVisible();
    expect(querySql("select church_name from public.settings;")).toBe(RENAMED_CHURCH);
    expect(querySql("select logo_path like 'logo-%.png' from public.settings;")).toBe("t");

    await page.getByRole("button", { name: "Remove logo" }).click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(brandArea.locator('img[src*="/church-logo/"]')).toHaveCount(0);
    expect(querySql("select logo_path is null from public.settings;")).toBe("t");
    await expectNoAxeViolations(page);
  });
});

test.describe("church profile settings as the secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should not open the church profile page", async ({ page }) => {
    await page.goto(CHURCH_SETTINGS_PATH);

    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByLabel("Church name")).toHaveCount(0);
  });
});

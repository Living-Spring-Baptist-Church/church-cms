import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";

import { expectNoAxeViolations, hasHorizontalOverflow } from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { chooseOption } from "./support/select-field";
import { signInAsSuperAdmin } from "./support/staff-admin";

// LBC-63. LOCAL ONLY: the shared local database, so every run registers its own fake visitor.
const MEMBERS_PATH = "/members";
const JOURNEY_TIMEOUT_MILLISECONDS = 240_000;
const CONSENT_LABEL = "They agreed to the church keeping these details";
const PROFILE_PATH_PATTERN = /\/members\/[0-9a-f-]{36}$/;
const SEEDED_MEMBER_PATH = "/members/40000000-0000-4000-8000-000000000001";
const PHONE_SUFFIX_DIGITS = 6;

function uniqueLastName(testInfo: TestInfo, role: string): string {
  return `Qa${role}${testInfo.project.name.replace(/[^A-Za-z]/g, "")}${String(Date.now())}`;
}

function toast(page: Page, message: string) {
  return page.getByText(message).filter({ visible: true }).first();
}

function tab(page: Page, name: string) {
  return page.getByRole("tab", { name, exact: true });
}

async function openTab(page: Page, name: string): Promise<void> {
  await tab(page, name).click();
  await expect(tab(page, name)).toHaveAttribute("aria-selected", "true");
}

async function expectTabs(page: Page, shown: readonly string[], hidden: readonly string[]) {
  for (const name of shown) {
    await expect(tab(page, name)).toBeVisible();
  }
  for (const name of hidden) {
    await expect(tab(page, name)).toHaveCount(0);
  }
}

async function expectCleanPage(page: Page): Promise<void> {
  await expectNoAxeViolations(page);
  expect(await hasHorizontalOverflow(page)).toBe(false);
}

/** The secretary registers a fake visitor and the profile path comes back. */
async function registerVisitor(browser: Browser, fullName: string): Promise<string> {
  const context = await browser.newContext({ storageState: authStatePath("secretary") });
  const page = await context.newPage();
  const [firstName = "", lastName = ""] = fullName.split(" ");
  await page.goto(MEMBERS_PATH);
  await page.getByRole("button", { name: "New visitor" }).click();
  const dialog = page.getByRole("dialog", { name: "New visitor" });
  await dialog.getByLabel("First name").fill(firstName);
  await dialog.getByLabel("Last name").fill(lastName);
  await dialog.getByRole("checkbox", { name: CONSENT_LABEL }).check();
  await dialog.getByRole("button", { name: "Register visitor" }).click();
  await expect(page).toHaveURL(PROFILE_PATH_PATTERN);
  const profilePath = new URL(page.url()).pathname;
  await context.close();
  return profilePath;
}

test.describe("the profile tabs as the secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should edit the extra details, see Activity, and have no Medical or Pastoral tab", async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(JOURNEY_TIMEOUT_MILLISECONDS);
    const fullName = `Efua ${uniqueLastName(testInfo, "Sec")}`;
    const secondPhone = `0249${String(Date.now()).slice(-PHONE_SUFFIX_DIGITS)}`;
    const profilePath = await registerVisitor(browser, fullName);

    await test.step("shows only the secretary's tabs, usable by keyboard", async () => {
      await page.goto(profilePath);
      await expectTabs(
        page,
        ["Overview", "Contact & family", "Church life", "Attendance", "Activity"],
        ["Medical", "Pastoral notes", "Giving", "Account"],
      );
      await expectCleanPage(page);
      await tab(page, "Overview").focus();
      await page.keyboard.press("ArrowRight");
      await expect(tab(page, "Contact & family")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\?tab=contact$/);
      await expect(tab(page, "Contact & family")).toHaveAttribute("aria-selected", "true");
    });

    await test.step("edits the extra details on their page", async () => {
      await openTab(page, "Overview");
      await page.getByRole("link", { name: "Edit profile details" }).click();
      await expect(
        page.getByRole("heading", { level: 1, name: `Edit profile details of ${fullName}` }),
      ).toBeVisible();
      await page.getByLabel("Preferred name").fill("Maame Efua");
      await page.getByLabel("Occupation").fill("Seamstress");
      await page.getByLabel("Second phone").fill(secondPhone);
      await chooseOption(page.getByRole("combobox", { name: "How they joined" }), "Transfer");
      await page.getByLabel("Leadership titles").fill("Choir leader");
      await expectCleanPage(page);
      await page.getByRole("button", { name: "Save details" }).click();
      await expect(toast(page, `Profile details of ${fullName} saved`)).toBeVisible();
      await expect(page).toHaveURL(PROFILE_PATH_PATTERN);
      await expect(page.getByText("Seamstress")).toBeVisible();
    });

    await test.step("shows the details on Contact & family and Church life", async () => {
      await openTab(page, "Contact & family");
      await expect(page.getByText(`+233${secondPhone.slice(1)}`)).toBeVisible();
      await expectCleanPage(page);
      await openTab(page, "Church life");
      await expect(page.getByText("Choir leader")).toBeVisible();
      await expect(page.getByText("Transfer", { exact: true })).toBeVisible();
    });

    await test.step("lists the change on Activity without values", async () => {
      await openTab(page, "Activity");
      const activity = page.getByRole("region", { name: "Activity", exact: true });
      await expect(activity.getByText(/Changed .*preferred name/).first()).toBeVisible();
      await expect(activity.getByText("Seamstress")).toHaveCount(0);
      await expectCleanPage(page);
    });
  });
});

test.describe("the profile tabs as the pastor", () => {
  test.use({ storageState: authStatePath("pastor") });

  test("should add a pastoral note and have no Activity tab", async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(JOURNEY_TIMEOUT_MILLISECONDS);
    const fullName = `Kojo ${uniqueLastName(testInfo, "Pas")}`;
    const note = `Visited the family, run ${String(Date.now())}`;
    const profilePath = await registerVisitor(browser, fullName);

    await page.goto(profilePath);
    await expectTabs(page, ["Pastoral notes", "Giving"], ["Activity", "Medical", "Account"]);
    await openTab(page, "Pastoral notes");
    await expect(page.getByText("No pastoral notes yet. Add the first one.")).toBeVisible();
    await page.getByRole("button", { name: "Add note" }).click();
    const dialog = page.getByRole("dialog", { name: "Add pastoral note" });
    await expectNoAxeViolations(page);
    await dialog.getByLabel("Note").fill(note);
    await dialog.getByRole("button", { name: "Save note" }).click();
    await expect(toast(page, `Note about ${fullName} saved`)).toBeVisible();
    await expect(page.getByText(note)).toBeVisible();
    await expectCleanPage(page);
    await openTab(page, "Giving");
    await expect(page.getByText(/Coming soon/)).toBeVisible();
  });
});

test.describe("the profile tabs as the super admin", () => {
  test("should save medical notes", async ({ page, browser }, testInfo) => {
    test.setTimeout(JOURNEY_TIMEOUT_MILLISECONDS);
    const fullName = `Akosua ${uniqueLastName(testInfo, "Adm")}`;
    const allergies = `Peanuts, run ${String(Date.now())}`;
    const profilePath = await registerVisitor(browser, fullName);
    await signInAsSuperAdmin(page);

    await page.goto(profilePath);
    await expectTabs(page, ["Medical", "Activity"], ["Pastoral notes", "Account"]);
    await openTab(page, "Medical");
    await expect(page.getByText("No allergies or medical notes recorded.")).toBeVisible();
    await page.getByRole("button", { name: "Edit medical notes" }).click();
    const dialog = page.getByRole("dialog", { name: "Medical notes" });
    await dialog.getByLabel("Allergies").fill(allergies);
    await dialog.getByLabel("Medical notes").fill("Carries an inhaler");
    await dialog.getByRole("button", { name: "Save notes" }).click();
    await expect(toast(page, `Medical notes of ${fullName} saved`)).toBeVisible();
    await expect(page.getByText(allergies)).toBeVisible();
    await expectCleanPage(page);
  });
});

test.describe("the profile as the usher", () => {
  test.use({ storageState: authStatePath("usher") });

  test("should not open a member profile", async ({ page }) => {
    await page.goto(`${SEEDED_MEMBER_PATH}?tab=medical`);

    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("tablist")).toHaveCount(0);
  });
});

import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";

import { expectNoAxeViolations, hasHorizontalOverflow } from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { chooseOption } from "./support/select-field";

// LBC-29 (MEM-02). LOCAL ONLY: the shared local database, so every run registers its own fake visitors.
const MEMBERS_PATH = "/members";
const FOLLOW_UPS_PATH = "/follow-ups";
const OVERDUE_PATH = "/follow-ups?status=overdue";
const JOURNEY_TIMEOUT_MILLISECONDS = 240_000;
const CONSENT_LABEL = "They agreed to the church keeping these details";
const HOW_HEARD = "A friend from work";
const SECRETARY_NAME = "Demo Secretary";
const MILLISECONDS_PER_DAY = 86_400_000;
const PROFILE_PATH_PATTERN = /\/members\/[0-9a-f-]{36}$/;

/** A last name no seed record or earlier run holds. */
function uniqueLastName(testInfo: TestInfo, role: string): string {
  return `Qa${role}${testInfo.project.name.replace(/[^A-Za-z]/g, "")}${String(Date.now())}`;
}

/** Yesterday in the church time zone (Accra is UTC all year), as a date input value. */
function yesterday(): string {
  return new Date(Date.now() - MILLISECONDS_PER_DAY).toISOString().slice(0, "YYYY-MM-DD".length);
}

function toast(page: Page, message: string) {
  return page.getByText(message).filter({ visible: true }).first();
}

/** Registers a visitor from the members list as the signed-in page and returns their profile path. */
async function registerVisitor(page: Page, fullName: string): Promise<string> {
  const [firstName = "", lastName = ""] = fullName.split(" ");
  await page.goto(MEMBERS_PATH);
  await page.getByRole("button", { name: "New visitor" }).click();
  const dialog = page.getByRole("dialog", { name: "New visitor" });
  await dialog.getByLabel("First name").fill(firstName);
  await dialog.getByLabel("Last name").fill(lastName);
  await dialog.getByLabel("How they heard about us").fill(HOW_HEARD);
  await dialog.getByRole("checkbox", { name: CONSENT_LABEL }).check();
  await dialog.getByRole("button", { name: "Register visitor" }).click();
  await expect(page).toHaveURL(PROFILE_PATH_PATTERN);
  await expect(page.getByRole("heading", { level: 1, name: fullName })).toBeVisible();
  return new URL(page.url()).pathname;
}

async function registerAsSecretary(browser: Browser, fullName: string): Promise<string> {
  const context = await browser.newContext({ storageState: authStatePath("secretary") });
  const secretaryPage = await context.newPage();
  const profilePath = await registerVisitor(secretaryPage, fullName);
  await context.close();
  return profilePath;
}

async function openTab(page: Page, name: string): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}

async function convertVisitor(page: Page, fullName: string): Promise<void> {
  await page.getByRole("button", { name: "Convert to member" }).click();
  const dialog = page.getByRole("dialog", { name: `Make ${fullName} a member?` });
  await expect(dialog.getByLabel("Join date")).not.toHaveValue("");
  await dialog.getByRole("button", { name: "Convert" }).click();
  await expect(toast(page, `${fullName} is now a member`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Convert to member" })).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Personal details" }).getByText("Active", { exact: true }),
  ).toBeVisible();
}

test.describe("visitor care as the secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should register a visitor, assign a follow-up, mark it done, then convert them", async ({
    page,
  }, testInfo) => {
    test.setTimeout(JOURNEY_TIMEOUT_MILLISECONDS);
    const fullName = `Kojo ${uniqueLastName(testInfo, "Sec")}`;
    const editLabel = `Edit follow-up for ${fullName}`;
    let profilePath = "";

    await test.step("registers the visitor from the New visitor dialog", async () => {
      await page.goto(MEMBERS_PATH);
      await page.getByRole("button", { name: "New visitor" }).click();
      await expect(page.getByRole("dialog", { name: "New visitor" })).toBeVisible();
      await expectNoAxeViolations(page);
      await page.keyboard.press("Escape");
      profilePath = await registerVisitor(page, fullName);
      await expect(toast(page, `${fullName} registered as a visitor`)).toBeVisible();
      await openTab(page, "Church life");
      await expect(page.getByText(HOW_HEARD)).toBeVisible();
    });

    await test.step("adds an overdue follow-up assigned to the secretary", async () => {
      await page.getByRole("button", { name: "Add follow-up" }).click();
      const dialog = page.getByRole("dialog", { name: "Add follow-up" });
      await chooseOption(dialog.getByRole("combobox", { name: "Assigned to" }), SECRETARY_NAME);
      await dialog.getByLabel("Due date").fill(yesterday());
      await dialog.getByLabel("Notes").fill("Call after Sunday service");
      await dialog.getByRole("button", { name: "Save follow-up" }).click();
      await expect(toast(page, `Follow-up added for ${fullName}`)).toBeVisible();
      const followUps = page.getByRole("region", { name: "Follow-ups" });
      await expect(followUps.getByText("Overdue").filter({ visible: true })).toBeVisible();
      await expect(followUps.getByText(SECRETARY_NAME).filter({ visible: true })).toBeVisible();
      await expectNoAxeViolations(page);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });

    await test.step("finds it among the overdue follow-ups and marks it done", async () => {
      await page.goto(OVERDUE_PATH);
      await expect(page.getByRole("link", { name: "Overdue" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(page.getByRole("link", { name: fullName })).toBeVisible();
      await expectNoAxeViolations(page);
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await page.getByRole("button", { name: editLabel }).click();
      const dialog = page.getByRole("dialog", { name: "Edit follow-up" });
      await chooseOption(dialog.getByRole("combobox", { name: "Status" }), "Done");
      await dialog.getByRole("button", { name: "Save follow-up" }).click();
      await expect(toast(page, `Follow-up for ${fullName} saved`)).toBeVisible();
      await expect(page.getByRole("button", { name: editLabel })).toHaveCount(0);
    });

    await test.step("converts the visitor to a member, keeping the follow-up", async () => {
      await page.goto(profilePath);
      await convertVisitor(page, fullName);
      await openTab(page, "Church life");
      const followUps = page.getByRole("region", { name: "Follow-ups" });
      await expect(
        followUps.getByText("Done", { exact: true }).filter({ visible: true }),
      ).toBeVisible();
      await expect(followUps.getByRole("button", { name: "Add follow-up" })).toHaveCount(0);
    });
  });
});

test.describe("visitor care as the pastor", () => {
  test.use({ storageState: authStatePath("pastor") });

  test("should convert a visitor without being offered visitor registration", async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(JOURNEY_TIMEOUT_MILLISECONDS);
    const fullName = `Ama ${uniqueLastName(testInfo, "Pas")}`;
    const profilePath = await registerAsSecretary(browser, fullName);

    await page.goto(MEMBERS_PATH);
    await expect(page.getByRole("button", { name: "New visitor" })).toHaveCount(0);
    await page.goto(profilePath);
    await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
    await expectNoAxeViolations(page);
    await convertVisitor(page, fullName);
  });
});

test.describe("visitor care as the usher", () => {
  test.use({ storageState: authStatePath("usher") });

  test("should see no follow-ups, no overdue card and no visitor registration", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Overdue follow-ups" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "New visitor" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Follow-ups" })).toHaveCount(0);
    await page.goto(FOLLOW_UPS_PATH);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

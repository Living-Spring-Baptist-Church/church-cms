import { expect, test, type Page } from "@playwright/test";

import { expectNoAxeViolations, hasHorizontalOverflow } from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { chooseOption } from "./support/select-field";
import { signInAsSuperAdmin } from "./support/staff-admin";

// LBC-28 (MEM-01, MEM-05). LOCAL ONLY: the shared local database, so every run uses its own fake names.
const MEMBERS_PATH = "/members";
const NEW_MEMBER_PATH = "/members/new";
const JOURNEY_TIMEOUT_MILLISECONDS = 240_000;
/** Kwame Mensah's seeded phone (supabase/seed.sql), typed the local way, to trigger the duplicate warning. */
const SEEDED_PHONE_TYPED = "020 000 0101";
const SEEDED_PHONE_OWNER = "Kwame Mensah";
const SEEDED_MEMBER_ID = "40000000-0000-4000-8000-000000000001";
const PHONE_SUFFIX_DIGITS = 6;
const CONSENT_LABEL = "They agreed to the church keeping these details";
const ARCHIVE_REASON = "Recorded twice by mistake";

/** A Ghana mobile number no seed record holds: 024 9 and six digits from the run. */
function uniquePhone(runNumber: number): string {
  return `0249${String(runNumber).slice(-PHONE_SUFFIX_DIGITS)}`;
}

async function saveForm(page: Page): Promise<void> {
  await page.getByRole("checkbox", { name: CONSENT_LABEL }).check();
  await page.getByRole("button", { name: "Save member" }).click();
}

test.describe("adding, editing and archiving a member as the secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should create with a duplicate warning, edit, archive with a reason, then let the super admin restore", async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(JOURNEY_TIMEOUT_MILLISECONDS);
    const runNumber = Date.now();
    const firstName = "Afua";
    const lastName = `Qa${testInfo.project.name.replace(/[^A-Za-z]/g, "")}${String(runNumber)}`;
    const fullName = `${firstName} ${lastName}`;
    let profilePath = "";

    await test.step("opens the form from the New member button on the list", async () => {
      await page.goto(MEMBERS_PATH);
      await page.getByRole("link", { name: "New member" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "New member" })).toBeVisible();
      await expectNoAxeViolations(page);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });

    await test.step("refuses a save without consent and a phone that is not Ghanaian", async () => {
      await page.getByLabel("First name").fill(firstName);
      await page.getByLabel("Last name").fill(lastName);
      await page.getByLabel("Phone").fill("12345");
      await page.getByRole("button", { name: "Save member" }).click();
      await expect(page.getByText("Record their consent before saving.")).toBeVisible();
      await expect(page.getByText("Enter a Ghana number, for example 024 123 4567.")).toBeVisible();
    });

    await test.step("warns about an existing phone, then saves anyway", async () => {
      await page.getByLabel("Phone").fill(SEEDED_PHONE_TYPED);
      await page.getByLabel("Date of birth").fill("1990-05-17");
      await chooseOption(page.getByRole("combobox", { name: "Gender" }), "Female");
      await saveForm(page);
      await expect(page.getByText("This person may already be recorded")).toBeVisible();
      await expect(page.getByRole("link", { name: new RegExp(SEEDED_PHONE_OWNER) })).toBeVisible();
      await page.getByRole("button", { name: "Save anyway" }).click();
      await expect(page.getByRole("heading", { level: 1, name: fullName })).toBeVisible();
      await expect(page.getByText("+233200000101")).toBeVisible();
      profilePath = new URL(page.url()).pathname;
      await expectNoAxeViolations(page);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });

    await test.step("edits the member with fresh consent", async () => {
      await page.getByRole("link", { name: "Edit", exact: true }).click();
      await expect(page.getByRole("heading", { level: 1, name: `Edit ${fullName}` })).toBeVisible();
      await expect(page.getByLabel("First name")).toHaveValue(firstName);
      await expect(page.getByRole("checkbox", { name: CONSENT_LABEL })).not.toBeChecked();
      await page.getByLabel("Phone").fill(uniquePhone(runNumber));
      await page.getByLabel("Email").fill(`afua.${String(runNumber)}@example.org`);
      await saveForm(page);
      await expect(page.getByRole("heading", { level: 1, name: fullName })).toBeVisible();
      await expect(page.getByText(`afua.${String(runNumber)}@example.org`)).toBeVisible();
      await expect(page.getByText("Female")).toBeVisible();
    });

    await test.step("archives with a reason after confirmation", async () => {
      await page.getByRole("button", { name: "Archive" }).click();
      const dialog = page.getByRole("dialog", { name: `Archive ${fullName}?` });
      await dialog.getByRole("button", { name: "Archive" }).click();
      await expect(dialog.getByText("Enter a reason.")).toBeVisible();
      await dialog.getByLabel("Reason").fill(ARCHIVE_REASON);
      await dialog.getByRole("button", { name: "Archive" }).click();
      await expect(page.getByText("This record is archived")).toBeVisible();
      await expect(page.getByText(`Reason: ${ARCHIVE_REASON}`)).toBeVisible();
      await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Restore" })).toHaveCount(0);
    });

    await test.step("lets the super admin restore the member", async () => {
      // Contexts from the test's browser take the project options, the secretary's session included: start empty.
      const adminContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
      const adminPage = await adminContext.newPage();
      await signInAsSuperAdmin(adminPage);
      await adminPage.goto(profilePath);
      await adminPage.getByRole("button", { name: "Restore" }).click();
      await expect(adminPage.getByRole("link", { name: "Edit", exact: true })).toBeVisible();
      await expect(adminPage.getByText("This record is archived")).toHaveCount(0);
      await adminContext.close();
    });
  });
});

test.describe("member writes hidden from the pastor", () => {
  test.use({ storageState: authStatePath("pastor") });

  test("should show the pastor no New, Edit or Archive and keep the form routes closed", async ({
    page,
  }) => {
    await page.goto(MEMBERS_PATH);
    await expect(page.getByRole("heading", { level: 1, name: "Members" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New member" })).toHaveCount(0);

    await page.goto(`${MEMBERS_PATH}/${SEEDED_MEMBER_ID}`);
    await expect(page.getByRole("heading", { level: 1, name: SEEDED_PHONE_OWNER })).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Archive" })).toHaveCount(0);
    await expectNoAxeViolations(page);

    for (const closedPath of [NEW_MEMBER_PATH, `${MEMBERS_PATH}/${SEEDED_MEMBER_ID}/edit`]) {
      await page.goto(closedPath);
      await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    }
  });
});

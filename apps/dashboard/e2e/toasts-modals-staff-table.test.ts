import { expect, test } from "@playwright/test";

import {
  expectNoAxeViolations,
  hasHorizontalOverflow,
  isMobileProject,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { signInAsSuperAdmin, SUPER_ADMIN } from "./support/staff-admin";
import {
  closeWithEscape,
  inviteStaffButton,
  openInviteDialog,
  openStaffDetails,
  STAFF_PATH,
  staffNameButton,
  toastRegion,
} from "./support/staff-page";

// LBC-62. LOCAL ONLY: the shared local database, so every run uses its own fake names. The invite
// needs the invite-staff edge function served, as in staff-management.test.ts.
const JOURNEY_TIMEOUT_MILLISECONDS = 240_000;
const SAVE_TIMEOUT_MILLISECONDS = 30_000;
const PHONE_SUFFIX_DIGITS = 6;
const CONSENT_LABEL = "They agreed to the church keeping these details";
const ADULT_DATE_OF_BIRTH = "1988-03-12";

/** A Ghana mobile number no seed record holds: 024 8 and six digits from the run. */
function uniquePhone(runNumber: number): string {
  return `0248${String(runNumber).slice(-PHONE_SUFFIX_DIGITS)}`;
}

test.describe("toasts after a member save", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should confirm the save in a toast on the profile the secretary lands on", async ({
    page,
  }, testInfo) => {
    const runNumber = Date.now();
    const fullName = `Esi Toast${testInfo.project.name.replace(/[^A-Za-z]/g, "")}${String(runNumber)}`;
    const [firstName = "", lastName = ""] = fullName.split(" ");

    await page.goto("/members/new");
    await page.getByLabel("First name").fill(firstName);
    await page.getByLabel("Last name").fill(lastName);
    await page.getByLabel("Phone").fill(uniquePhone(runNumber));
    // An adult: the secretary may not add a minor, and no date of birth counts as one.
    await page.getByLabel("Date of birth").fill(ADULT_DATE_OF_BIRTH);
    await page.getByRole("checkbox", { name: CONSENT_LABEL }).check();
    await page.getByRole("button", { name: "Save member" }).click();

    await expect(page.getByRole("heading", { level: 1, name: fullName })).toBeVisible({
      timeout: SAVE_TIMEOUT_MILLISECONDS,
    });
    const toast = toastRegion(page)
      .getByRole("listitem")
      .filter({ hasText: `${fullName} saved` });
    await expect(toast).toBeVisible();
    await expectNoAxeViolations(page);
    await toast.getByRole("button", { name: "Dismiss" }).click();
    await expect(toast).toHaveCount(0);
  });
});

test.describe("staff table, details and invite dialogs as the super admin", () => {
  test("should open the invite and details dialogs from the keyboard and confirm an invite in a toast", async ({
    page,
  }, testInfo) => {
    test.setTimeout(JOURNEY_TIMEOUT_MILLISECONDS);
    const isMobile = isMobileProject(testInfo);
    const inviteeEmail = `qa-lbc62-${testInfo.project.name}-${String(Date.now())}@demo.church`;

    await test.step("lists staff as a table on desktop and as cards at 375px", async () => {
      await signInAsSuperAdmin(page);
      await page.goto(STAFF_PATH);
      await expect(page.getByRole("heading", { level: 1, name: "Staff" })).toBeVisible();
      await expect(page.getByRole("table")).toBeVisible({ visible: !isMobile });
      await expect(page.getByRole("article", { name: SUPER_ADMIN.fullName })).toBeVisible({
        visible: isMobile,
      });
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await expectNoAxeViolations(page);
    });

    await test.step("opens the invite dialog, closes it with Escape and returns focus", async () => {
      await inviteStaffButton(page).focus();
      await page.keyboard.press("Enter");
      const invite = page.getByRole("dialog", { name: "Invite a staff member" });
      await expect(invite).toBeVisible();
      await expectNoAxeViolations(page);
      if (isMobile) {
        const dialogBox = await invite.boundingBox();
        const viewport = page.viewportSize();
        expect(Math.round((dialogBox?.y ?? 0) + (dialogBox?.height ?? 0))).toBe(viewport?.height);
      }
      await closeWithEscape(page, invite);
      await expect(inviteStaffButton(page)).toBeFocused();
    });

    await test.step("opens a staff member's details from their name and returns focus", async () => {
      const details = await openStaffDetails(page, SUPER_ADMIN.fullName);
      await expect(details.getByText(SUPER_ADMIN.email)).toBeVisible();
      await expect(details.getByLabel("Add a role")).toBeVisible();
      await expect(
        details.getByRole("button", { name: `Deactivate ${SUPER_ADMIN.fullName}` }),
      ).toBeVisible();
      await expectNoAxeViolations(page);
      await closeWithEscape(page, details);
      await expect(staffNameButton(page, SUPER_ADMIN.fullName)).toBeFocused();
    });

    await test.step("sends an invite, closes the dialog and shows a toast", async () => {
      const invite = await openInviteDialog(page);
      await invite.getByLabel("Email").fill(inviteeEmail);
      await invite.getByLabel("Full name").fill("Qa Toast Invitee");
      await invite.getByRole("checkbox", { name: "Usher" }).check();
      await invite.getByRole("button", { name: "Send invite" }).click();
      await expect(toastRegion(page).getByText(`Invite sent to ${inviteeEmail}`)).toBeVisible({
        timeout: SAVE_TIMEOUT_MILLISECONDS,
      });
      await expect(invite).toBeHidden();
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  });
});

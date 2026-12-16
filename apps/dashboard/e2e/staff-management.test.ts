import { expect, test, type Locator } from "@playwright/test";

import { expectNoAxeViolations, hasHorizontalOverflow } from "./support/overview-page";
import { FAKE_NEW_PASSWORD } from "./support/seed-staff";
import { chooseOption } from "./support/select-field";
import {
  countAuditRows,
  fetchInviteEmail,
  INVITE_EMAIL_SUBJECT,
  querySql,
  signInAsSuperAdmin,
  signInWithPassword,
  SUPER_ADMIN,
} from "./support/staff-admin";
import {
  closeWithEscape,
  openInviteDialog,
  openStaffDetails,
  STAFF_PATH,
  staffEntry,
  toastRegion,
} from "./support/staff-page";

// LBC-19 (SET-02). LOCAL ONLY: needs the invite-staff edge function served
// (`pnpm --filter @lbc/db supabase functions serve`) and Mailpit from the local stack.
const JOURNEY_TIMEOUT_MILLISECONDS = 300_000;
const LAST_SUPER_ADMIN_MESSAGE =
  "You cannot remove or deactivate the last super admin. Make someone else a super admin first.";

function selectStaffId(email: string): string {
  return querySql(
    `select s.id from public.staff s join auth.users u on u.id = s.id where u.email = '${email}';`,
  );
}

test.describe("staff management by the super admin", () => {
  test("should invite, accept, change roles, guard the last super admin and deactivate when the super admin manages staff", async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(JOURNEY_TIMEOUT_MILLISECONDS);
    const runId = `${testInfo.project.name}-${String(Date.now())}`;
    const inviteeEmail = `qa-lbc19-${runId}@demo.church`;
    // Apostrophe, diacritics and a hyphen: names from the congregation must survive the round trip.
    const inviteeName = `Abena O'Brien-Ñkansah Kwámè ${runId}`;

    await test.step("lists staff with roles and status", async () => {
      await signInAsSuperAdmin(page);
      await page.goto(STAFF_PATH);
      await expect(page.getByRole("heading", { level: 1, name: "Staff" })).toBeVisible();
      const ownEntry = staffEntry(page, SUPER_ADMIN.fullName);
      await expect(ownEntry.getByText(SUPER_ADMIN.email)).toBeVisible();
      await expect(ownEntry.getByText("Active", { exact: true })).toBeVisible();
      await expect(ownEntry.getByText("Super admin", { exact: true })).toBeVisible();
      await expect(
        staffEntry(page, "Demo Usher").getByText("Usher", { exact: true }),
      ).toBeVisible();
      await expectNoAxeViolations(page);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });

    let inviteDialog: Locator = page.locator("dialog");

    await test.step("requires a department when department head is chosen in the invite", async () => {
      inviteDialog = await openInviteDialog(page);
      await inviteDialog.getByLabel("Email").fill(inviteeEmail);
      await inviteDialog.getByLabel("Full name").fill(inviteeName);
      await inviteDialog.getByRole("checkbox", { name: "Department head" }).check();
      await inviteDialog.getByRole("button", { name: "Send invite" }).click();
      await expect(inviteDialog.getByText("Choose the department they lead.")).toBeVisible();
      await inviteDialog.getByRole("checkbox", { name: "Department head" }).uncheck();
    });

    await test.step("invites by email with roles, once even on a double click", async () => {
      await inviteDialog.getByRole("checkbox", { name: "Usher" }).check();
      await inviteDialog.getByRole("button", { name: "Send invite" }).dblclick();
      await expect(toastRegion(page).getByText(`Invite sent to ${inviteeEmail}`)).toBeVisible({
        timeout: 30_000,
      });
      await expect(inviteDialog).toBeHidden();
      await expect(staffEntry(page, inviteeName)).toBeVisible();
      await expect(
        staffEntry(page, inviteeName).getByText("Invite not accepted yet"),
      ).toBeVisible();
      expect(querySql(`select count(*) from auth.users where email = '${inviteeEmail}';`)).toBe(
        "1",
      );
    });

    const inviteeId = selectStaffId(inviteeEmail);

    await test.step("logs the invite in the audit trail", () => {
      expect(
        countAuditRows({
          tableName: "staff",
          action: "INSERT",
          actorId: SUPER_ADMIN.id,
          where: `record_id = '${inviteeId}'`,
        }),
      ).toBe(1);
      expect(
        countAuditRows({
          tableName: "staff_roles",
          action: "INSERT",
          actorId: SUPER_ADMIN.id,
          where: `new_data->>'staff_id' = '${inviteeId}' and new_data->>'role' = 'usher'`,
        }),
      ).toBe(1);
    });

    const inviteeContext = await browser.newContext({
      viewport: testInfo.project.use.viewport ?? null,
      isMobile: testInfo.project.use.isMobile ?? false,
      hasTouch: testInfo.project.use.hasTouch ?? false,
      timezoneId: "Africa/Accra",
      locale: "en-GH",
    });
    const inviteePage = await inviteeContext.newPage();

    await test.step("invitee gets the Supabase invite email, sets a password and signs in", async () => {
      const inviteEmail = await fetchInviteEmail(inviteeEmail);
      expect(inviteEmail.subject).toBe(INVITE_EMAIL_SUBJECT);
      expect(inviteEmail.count).toBe(1);
      // The email links to the Supabase site URL; open the same path on the server under test.
      const inviteLink = new URL(inviteEmail.link);
      await inviteePage.goto(
        new URL(`${inviteLink.pathname}${inviteLink.search}`, page.url()).toString(),
      );
      await expect(
        inviteePage.getByRole("heading", { name: "Choose your password" }),
      ).toBeVisible();
      await inviteePage.waitForLoadState("networkidle");
      await expectNoAxeViolations(inviteePage);
      await inviteePage.getByLabel("New password").fill(FAKE_NEW_PASSWORD);
      await inviteePage.getByLabel("Confirm password").fill(FAKE_NEW_PASSWORD);
      await inviteePage.getByRole("button", { name: "Set password" }).click();
      await expect(inviteePage).toHaveURL(/\/login\?/, { timeout: 30_000 });
      await expect(inviteePage.getByText("Password set. Sign in to continue.")).toBeVisible();
      await expectNoAxeViolations(inviteePage);
      await signInWithPassword(inviteePage, {
        email: inviteeEmail,
        password: FAKE_NEW_PASSWORD,
        fullName: inviteeName,
      });
    });

    await test.step("shows the invitee as active after they sign in", async () => {
      await page.reload();
      await expect(
        staffEntry(page, inviteeName).getByText("Active", { exact: true }),
      ).toBeVisible();
    });

    await test.step("adds department head only with a department", async () => {
      const details = await openStaffDetails(page, inviteeName);
      await chooseOption(details.getByLabel("Add a role"), "Department head");
      await details.getByRole("button", { name: "Add role" }).click();
      await expect(details.getByText("Choose the department they lead.")).toBeVisible();
      await chooseOption(details.getByLabel("Department"), "Youth");
      await details.getByRole("button", { name: "Add role" }).click();
      await expect(details.getByText("Department head, Youth")).toBeVisible({ timeout: 30_000 });
      await expect(toastRegion(page).getByText("Department head role added")).toBeVisible();
      expect(
        countAuditRows({
          tableName: "staff_roles",
          action: "INSERT",
          actorId: SUPER_ADMIN.id,
          where: `new_data->>'staff_id' = '${inviteeId}' and new_data->>'role' = 'department_head'`,
        }),
      ).toBe(1);
    });

    await test.step("removes a role", async () => {
      const details = page.getByRole("dialog", { name: inviteeName, exact: true });
      await details.getByRole("button", { name: `Remove Usher from ${inviteeName}` }).click();
      await expect(
        details.getByRole("button", { name: `Remove Usher from ${inviteeName}` }),
      ).toHaveCount(0, { timeout: 30_000 });
      await expect(details.getByRole("button", { name: /^Remove / })).toHaveCount(1);
      await expect(details.getByText("Department head, Youth")).toBeVisible();
      await expect(toastRegion(page).getByText(`Usher removed from ${inviteeName}`)).toBeVisible();
      await closeWithEscape(page, details);
      expect(
        countAuditRows({
          tableName: "staff_roles",
          action: "DELETE",
          actorId: SUPER_ADMIN.id,
          where: `old_data->>'staff_id' = '${inviteeId}' and old_data->>'role' = 'usher'`,
        }),
      ).toBe(1);
    });

    await test.step("refuses to remove the last super admin role with a clear message", async () => {
      const ownDetails = await openStaffDetails(page, SUPER_ADMIN.fullName);
      await ownDetails
        .getByRole("button", { name: `Remove Super admin from ${SUPER_ADMIN.fullName}` })
        .click();
      await expect(ownDetails.getByText(LAST_SUPER_ADMIN_MESSAGE)).toBeVisible({
        timeout: 30_000,
      });
      await expect(
        ownDetails.getByRole("button", { name: `Remove Super admin from ${SUPER_ADMIN.fullName}` }),
      ).toBeVisible();
    });

    await test.step("refuses to deactivate the last super admin, and the dialog returns focus", async () => {
      const openButton = page.getByRole("button", { name: `Deactivate ${SUPER_ADMIN.fullName}` });
      await openButton.click();
      const dialog = page.getByRole("dialog", { name: `Deactivate ${SUPER_ADMIN.fullName}?` });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
      await expectNoAxeViolations(page);
      await dialog.getByRole("button", { name: "Deactivate", exact: true }).click();
      await expect(dialog.getByRole("alert")).toHaveText(LAST_SUPER_ADMIN_MESSAGE, {
        timeout: 30_000,
      });
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(openButton).toBeFocused();
      await closeWithEscape(page, page.getByRole("dialog", { name: SUPER_ADMIN.fullName }));
      expect(querySql(`select is_active from public.staff where id = '${SUPER_ADMIN.id}';`)).toBe(
        "t",
      );
    });

    await test.step("deactivates the invitee, keeps the record and ends their session", async () => {
      const details = await openStaffDetails(page, inviteeName);
      await details.getByRole("button", { name: `Deactivate ${inviteeName}` }).click();
      const dialog = page.getByRole("dialog", { name: `Deactivate ${inviteeName}?` });
      await dialog.getByRole("button", { name: "Deactivate", exact: true }).click();
      await expect(dialog).toBeHidden({ timeout: 30_000 });
      await expect(toastRegion(page).getByText(`${inviteeName} deactivated`)).toBeVisible();
      await expect(details.getByText("Deactivated", { exact: true })).toBeVisible();
      await expect(details.getByText("Department head, Youth")).toBeVisible();
      await closeWithEscape(page, details);
      await expect(staffEntry(page, inviteeName).getByText("Deactivated")).toBeVisible();
      expect(querySql(`select is_active from public.staff where id = '${inviteeId}';`)).toBe("f");
      expect(querySql(`select count(*) from auth.sessions where user_id = '${inviteeId}';`)).toBe(
        "0",
      );
      expect(
        countAuditRows({
          tableName: "staff",
          action: "UPDATE",
          actorId: SUPER_ADMIN.id,
          where: `record_id = '${inviteeId}' and new_data->>'is_active' = 'false'`,
        }),
      ).toBe(1);

      await inviteePage.goto(new URL("/", inviteePage.url()).toString());
      await expect(inviteePage).toHaveURL(/\/login/, { timeout: 30_000 });
      await expect(inviteePage.getByRole("navigation", { name: "Main" })).toHaveCount(0);
      await expectNoAxeViolations(page);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });

    await test.step("the deactivated invitee cannot sign in again", async () => {
      await inviteePage.getByLabel("Email").fill(inviteeEmail);
      await inviteePage.getByLabel("Password").fill(FAKE_NEW_PASSWORD);
      await inviteePage.getByRole("button", { name: "Sign in" }).click();
      await expect(inviteePage.getByRole("navigation", { name: "Main" })).toHaveCount(0);
      await expect(inviteePage).toHaveURL(/\/login/);
    });

    await inviteeContext.close();
  });

  test("should explain every refusal when the invite is empty, too long or for an existing account", async ({
    page,
  }) => {
    test.setTimeout(JOURNEY_TIMEOUT_MILLISECONDS);
    await signInAsSuperAdmin(page);
    await page.goto(STAFF_PATH);
    const invite = await openInviteDialog(page);
    const sendInvite = invite.getByRole("button", { name: "Send invite" });
    await sendInvite.click();
    await expect(invite.getByText("Enter a valid email address.")).toBeVisible();
    await expect(invite.getByText("Enter their full name.")).toBeVisible();
    await expect(invite.getByText("Choose at least one role.")).toBeVisible();

    await invite.getByLabel("Full name").fill("A".repeat(201));
    await sendInvite.click();
    await expect(invite.getByText("The name is too long.")).toBeVisible();

    const staffCountBefore = querySql("select count(*) from public.staff;");
    await invite.getByLabel("Email").fill("  USHER@Demo.Church ");
    await invite.getByLabel("Full name").fill("Kofi Duplicate");
    await invite.getByRole("checkbox", { name: "Secretary" }).check();
    await sendInvite.click();
    await expect(invite.getByText("Someone with this email already has an account.")).toBeVisible({
      timeout: 30_000,
    });
    expect(querySql("select count(*) from public.staff;")).toBe(staffCountBefore);
    await expectNoAxeViolations(page);
  });

  test("should show the invalid link screen when the invite link has no token", async ({
    page,
  }) => {
    await page.goto("/auth/accept-invite?type=invite");
    await expect(
      page.getByRole("heading", { name: "This invite link cannot be used" }),
    ).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test("should explain the link is invalid when a made-up token is submitted", async ({ page }) => {
    await page.goto("/auth/accept-invite?token_hash=qa-made-up-token&type=invite");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("New password").fill(FAKE_NEW_PASSWORD);
    await page.getByLabel("Confirm password").fill(FAKE_NEW_PASSWORD);
    await page.getByRole("button", { name: "Set password" }).click();
    await expect(
      page.getByText(
        "This invite link is invalid or has expired. Ask your administrator for a new invite.",
      ),
    ).toBeVisible({ timeout: 30_000 });
  });
});

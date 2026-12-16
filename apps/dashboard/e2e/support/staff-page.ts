import { expect, type Locator, type Page } from "@playwright/test";

// LBC-62: the staff list is a table on desktop and cards on phones; a name opens a details dialog
// and the invite form lives in a dialog behind the Invite staff button.
export const STAFF_PATH = "/settings/staff";
export const INVITE_DIALOG_NAME = "Invite a staff member";

/** The visible button carrying a staff member's name, in the table row or the phone card. */
export function staffNameButton(page: Page, fullName: string): Locator {
  return page.getByRole("button", { name: fullName, exact: true });
}

/** A staff member's table row on desktop, or their card on phones. */
export function staffEntry(page: Page, fullName: string): Locator {
  return page
    .getByRole("row")
    .filter({ has: staffNameButton(page, fullName) })
    .or(page.getByRole("article", { name: fullName, exact: true }));
}

/** Opens a staff member's details from their name and returns the dialog. */
export async function openStaffDetails(page: Page, fullName: string): Promise<Locator> {
  await staffNameButton(page, fullName).click();
  const details = page.getByRole("dialog", { name: fullName, exact: true });
  await expect(details).toBeVisible();
  return details;
}

/** Closes the open dialog with Escape and waits for it to leave. */
export async function closeWithEscape(page: Page, dialog: Locator): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
}

export function inviteStaffButton(page: Page): Locator {
  return page.getByRole("button", { name: "Invite staff" });
}

/** Opens the invite form in its dialog and returns the dialog. */
export async function openInviteDialog(page: Page): Promise<Locator> {
  await inviteStaffButton(page).click();
  const dialog = page.getByRole("dialog", { name: INVITE_DIALOG_NAME });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** The toast region; outcome messages such as "Member saved" appear here. */
export function toastRegion(page: Page): Locator {
  return page.getByRole("region", { name: "Updates" });
}

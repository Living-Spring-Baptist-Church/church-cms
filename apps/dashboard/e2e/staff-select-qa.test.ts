import { expect, test, type Page } from "@playwright/test";

import { expectNoAxeViolations, hasHorizontalOverflow } from "./support/overview-page";
import { submittedSelectValue } from "./support/select-field";
import { signInAsSuperAdmin } from "./support/staff-admin";

// LBC-61 input polish QA: the staff Add role and Department dropdowns as the super admin, at 375px and
// desktop. Validation and keyboard only: nothing here is submitted successfully, so no data changes.

const STAFF_PATH = "/settings/staff";
const USHER_CARD_NAME = "Demo Usher";

async function openStaff(page: Page): Promise<void> {
  await signInAsSuperAdmin(page);
  await page.goto(STAFF_PATH);
  await expect(page.getByRole("heading", { level: 1, name: "Staff" })).toBeVisible();
}

test.describe("staff dropdowns as the super admin", () => {
  test("should focus the role dropdown and show the error when Add role is pressed with no role", async ({
    page,
  }) => {
    await openStaff(page);
    const card = page.getByRole("article", { name: USHER_CARD_NAME });
    const roleField = card.getByRole("combobox", { name: "Add a role" });
    await expect(roleField).toHaveText("Choose a role");

    await card.getByRole("button", { name: "Add role" }).click();

    await expect(card.getByText("Choose a role.", { exact: true })).toBeVisible();
    await expect(roleField).toBeFocused();
    await expect(roleField).toHaveAttribute("aria-invalid", "true");
  });

  test("should pick department head and a department from the keyboard when the role needs one", async ({
    page,
  }) => {
    await openStaff(page);
    const card = page.getByRole("article", { name: USHER_CARD_NAME });
    const roleField = card.getByRole("combobox", { name: "Add a role" });
    await roleField.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.type("Department head");
    await page.keyboard.press("Enter");
    await expect(roleField).toHaveText("Department head");
    await expect(roleField).toBeFocused();

    const departmentField = card.getByRole("combobox", { name: "Department" });
    await expect(departmentField).toHaveText("Choose a department");
    await card.getByRole("button", { name: "Add role" }).click();
    await expect(card.getByText("Choose the department they lead.")).toBeVisible();
    await expect(departmentField).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("listbox")).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await page.keyboard.press("Escape");
    await expect(departmentField).toBeFocused();
    await expectNoAxeViolations(page);
  });

  test("should carry the chosen department in the invite form when department head is ticked", async ({
    page,
  }) => {
    await openStaff(page);
    await page.getByRole("checkbox", { name: "Department head" }).first().check();
    const inviteForm = page.locator("form", {
      has: page.getByRole("button", { name: "Send invite" }),
    });
    const departmentField = inviteForm.getByRole("combobox", { name: "Department" });
    await departmentField.click();
    const firstDepartment = page.getByRole("option").nth(1);
    const departmentName = (await firstDepartment.innerText()).trim();
    await firstDepartment.click();
    await expect(departmentField).toHaveText(departmentName);
    await expect(inviteForm.locator(submittedSelectValue(page, "departmentId"))).not.toHaveValue(
      "",
    );
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });
});

import type { Locator, Page } from "@playwright/test";

/** Opens a SelectField (a Radix dropdown, not a native select) and picks the choice with this label. */
export async function chooseOption(field: Locator, optionLabel: string): Promise<void> {
  await field.click();
  // The open list is portalled to the page body, outside any card the field sits in.
  await field.page().getByRole("option", { name: optionLabel, exact: true }).click();
}

/** The value a SelectField submits with its form: Radix keeps a hidden native select with the field's name. */
export function submittedSelectValue(page: Page, fieldName: string): Locator {
  return page.locator(`select[name="${fieldName}"]`);
}

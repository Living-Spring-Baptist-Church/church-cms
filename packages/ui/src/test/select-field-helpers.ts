import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

/** Opens a SelectField and returns the label of every choice, in order, leaving the list open. */
export async function openSelectOptions(
  user: UserEvent,
  field: HTMLElement,
): Promise<readonly string[]> {
  await user.click(field);
  const options = await screen.findAllByRole("option");
  return options.map((option) => option.textContent);
}

/** Opens a SelectField and picks the choice with the given label, the way a user would. */
export async function chooseSelectOption(
  user: UserEvent,
  field: HTMLElement,
  optionLabel: string,
): Promise<void> {
  await user.click(field);
  await user.click(await screen.findByRole("option", { name: optionLabel }));
}

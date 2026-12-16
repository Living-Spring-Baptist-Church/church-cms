import { chooseSelectOption } from "@lbc/ui/testing/select-field";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { SaveFollowUpAction } from "@core/types/visitors.types";
import { renderWithToaster } from "@test/render-with-toaster";

import { AddFollowUpButton } from "./add-follow-up-button";

const VISITOR_ID = "40000000-0000-4000-8000-000000000950";
const STAFF_ID = "10000000-0000-4000-8000-000000000950";

describe("AddFollowUpButton", () => {
  it("should add a pending follow-up with the chosen assignee and announce it", async () => {
    const saveFollowUp = vi
      .fn<SaveFollowUpAction>()
      .mockResolvedValue({ ok: true, data: undefined });
    renderWithToaster(
      <AddFollowUpButton
        memberId={VISITOR_ID}
        visitorName="Yaw Ofori"
        assignees={[{ id: STAFF_ID, fullName: "Esi Demo" }]}
        saveFollowUp={saveFollowUp}
      />,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Add follow-up" }));
    const dialog = screen.getByRole("dialog", { name: "Add follow-up" });
    expect(within(dialog).queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
    await chooseSelectOption(
      user,
      within(dialog).getByRole("combobox", { name: "Assigned to" }),
      "Esi Demo",
    );
    await user.type(within(dialog).getByLabelText("Notes"), "Call on Tuesday");
    await user.click(within(dialog).getByRole("button", { name: "Save follow-up" }));

    await waitFor(() => {
      expect(saveFollowUp).toHaveBeenCalledWith(
        expect.objectContaining({
          followupId: null,
          memberId: VISITOR_ID,
          assignedTo: STAFF_ID,
          notes: "Call on Tuesday",
        }),
      );
    });
    expect(await screen.findByText("Follow-up added for Yaw Ofori")).toBeInTheDocument();
  });

  it("should say when the staff list could not load", async () => {
    renderWithToaster(
      <AddFollowUpButton
        memberId={VISITOR_ID}
        visitorName="Yaw Ofori"
        assignees={null}
        saveFollowUp={vi.fn<SaveFollowUpAction>()}
      />,
    );

    await userEvent.setup().click(screen.getByRole("button", { name: "Add follow-up" }));

    expect(
      screen.getByText("Staff could not load. You can still save without an assignee."),
    ).toBeInTheDocument();
  });
});

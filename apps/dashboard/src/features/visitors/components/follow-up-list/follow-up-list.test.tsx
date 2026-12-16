import { chooseSelectOption } from "@lbc/ui/testing/select-field";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { FollowUpRow, SaveFollowUpAction } from "@core/types/visitors.types";
import { renderWithToaster } from "@test/render-with-toaster";

import { FollowUpList } from "./follow-up-list";

const VISITOR_ID = "40000000-0000-4000-8000-000000000950";
const STAFF_ID = "10000000-0000-4000-8000-000000000950";
const FOLLOW_UP_ID = "50000000-0000-4000-8000-000000000950";
const ROW: FollowUpRow = {
  id: FOLLOW_UP_ID,
  status: "pending",
  dueOn: "2026-12-10",
  notes: "Call after service",
  assignedTo: STAFF_ID,
  assigneeName: "Esi Demo",
  isOverdue: true,
  visitor: { id: VISITOR_ID, fullName: "Yaw Ofori", phone: "+233240000950" },
};

function renderList(saveFollowUp = vi.fn<SaveFollowUpAction>(), showsVisitor = true) {
  renderWithToaster(
    <FollowUpList
      rows={[ROW]}
      showsVisitor={showsVisitor}
      emptyMessage="Nothing here."
      assignees={[{ id: STAFF_ID, fullName: "Esi Demo" }]}
      saveFollowUp={saveFollowUp}
    />,
  );
  return userEvent.setup();
}

describe("FollowUpList", () => {
  it("should show the empty message when there are no follow-ups", () => {
    renderWithToaster(
      <FollowUpList
        rows={[]}
        showsVisitor
        emptyMessage="Nothing here."
        assignees={null}
        saveFollowUp={vi.fn<SaveFollowUpAction>()}
      />,
    );

    expect(screen.getByText("Nothing here.")).toBeInTheDocument();
  });

  it("should show the visitor, the due date and overdue in words in the table", () => {
    renderList();

    const table = screen.getByRole("table");
    expect(within(table).getByRole("link", { name: "Yaw Ofori" })).toHaveAttribute(
      "href",
      `/members/${VISITOR_ID}`,
    );
    expect(within(table).getByText("10 December 2026")).toBeInTheDocument();
    expect(within(table).getByText("Overdue")).toBeInTheDocument();
    expect(within(table).getByText("Esi Demo")).toBeInTheDocument();
  });

  it("should leave out the visitor columns on the visitor's own profile", () => {
    renderList(vi.fn<SaveFollowUpAction>(), false);

    const table = screen.getByRole("table");
    expect(within(table).queryByRole("columnheader", { name: "Visitor" })).not.toBeInTheDocument();
    expect(within(table).getByRole("rowheader", { name: "10 December 2026" })).toBeInTheDocument();
  });

  it("should edit in a dialog, send every field and announce the save", async () => {
    const saveFollowUp = vi
      .fn<SaveFollowUpAction>()
      .mockResolvedValue({ ok: true, data: undefined });
    const user = renderList(saveFollowUp);

    await user.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Edit follow-up for Yaw Ofori",
      }),
    );
    const dialog = screen.getByRole("dialog", { name: "Edit follow-up" });
    await chooseSelectOption(
      user,
      within(dialog).getByRole("combobox", { name: "Status" }),
      "Done",
    );
    await user.click(within(dialog).getByRole("button", { name: "Save follow-up" }));

    await waitFor(() => {
      expect(saveFollowUp).toHaveBeenCalledWith({
        followupId: FOLLOW_UP_ID,
        memberId: VISITOR_ID,
        status: "done",
        assignedTo: STAFF_ID,
        dueOn: "2026-12-10",
        notes: "Call after service",
      });
    });
    expect(await screen.findByText("Follow-up for Yaw Ofori saved")).toBeInTheDocument();
  });

  it("should keep the dialog open with a plain message when the save fails", async () => {
    const saveFollowUp = vi.fn<SaveFollowUpAction>().mockResolvedValue({
      ok: false,
      error: { code: "forbidden", message: "You do not have permission to do that." },
    });
    const user = renderList(saveFollowUp);

    await user.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Edit follow-up for Yaw Ofori",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Save follow-up" }));

    expect(await screen.findByText("You do not have permission to do that.")).toBeInTheDocument();
  });
});

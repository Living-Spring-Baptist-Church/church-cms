import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithToaster } from "@test/render-with-toaster";

import { InviteStaffDialog } from "./invite-staff-dialog";

function renderDialog() {
  const inviteStaff = vi.fn().mockResolvedValue({ ok: true, data: undefined });
  renderWithToaster(<InviteStaffDialog departments={[]} inviteStaff={inviteStaff} />);
  return { inviteStaff, trigger: screen.getByRole("button", { name: "Invite staff" }) };
}

function inviteDialog() {
  // A closed dialog's title is hidden, so it is found by role alone.
  return screen.getByRole("dialog", { hidden: true });
}

describe("InviteStaffDialog", () => {
  it("should keep the form closed until Invite staff is pressed", async () => {
    const { trigger } = renderDialog();
    expect(inviteDialog()).not.toHaveAttribute("open");

    await userEvent.click(trigger);

    expect(screen.getByRole("dialog", { name: "Invite a staff member" })).toHaveAttribute("open");
    expect(inviteDialog()).toHaveAccessibleDescription(/email with a link/);
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("should close and return focus to the trigger when Close is pressed", async () => {
    const { trigger } = renderDialog();
    await userEvent.click(trigger);

    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(inviteDialog()).not.toHaveAttribute("open");
    expect(trigger).toHaveFocus();
  });

  it("should close and show a toast once the invite is sent", async () => {
    const { inviteStaff, trigger } = renderDialog();
    await userEvent.click(trigger);

    await userEvent.type(screen.getByLabelText("Email"), "new@demo.church");
    await userEvent.type(screen.getByLabelText("Full name"), "New Person");
    await userEvent.click(screen.getByRole("checkbox", { name: "Usher" }));
    await userEvent.click(screen.getByRole("button", { name: "Send invite" }));

    expect(inviteStaff).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(inviteDialog()).not.toHaveAttribute("open");
    });
    expect(screen.getByText("Invite sent to new@demo.church")).toBeInTheDocument();
  });
});

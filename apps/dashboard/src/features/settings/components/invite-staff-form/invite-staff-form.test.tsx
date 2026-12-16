import { chooseSelectOption } from "@lbc/ui/testing/select-field";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ActionResult } from "@core/errors/app-error";
import { renderWithToaster } from "@test/render-with-toaster";

import { InviteStaffForm } from "./invite-staff-form";

const DEPARTMENT_ID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const DEPARTMENTS = [{ id: DEPARTMENT_ID, name: "Choir" }];

function renderForm(result: ActionResult = { ok: true, data: undefined }) {
  const inviteStaff = vi.fn().mockResolvedValue(result);
  const onInvited = vi.fn();
  renderWithToaster(
    <InviteStaffForm departments={DEPARTMENTS} inviteStaff={inviteStaff} onInvited={onInvited} />,
  );
  return { inviteStaff, onInvited };
}

async function fillIn(email: string, fullName: string) {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Full name"), fullName);
}

describe("InviteStaffForm", () => {
  it("should send the invite with the chosen roles and confirm it", async () => {
    const { inviteStaff, onInvited } = renderForm();

    await fillIn("new@demo.church", "New Person");
    await userEvent.click(screen.getByRole("checkbox", { name: "Usher" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Secretary" }));
    await userEvent.click(screen.getByRole("button", { name: "Send invite" }));

    expect(inviteStaff).toHaveBeenCalledWith({
      email: "new@demo.church",
      fullName: "New Person",
      roles: ["secretary", "usher"],
      departmentId: null,
    });
    expect(await screen.findByText("Invite sent to new@demo.church")).toBeInTheDocument();
    expect(onInvited).toHaveBeenCalledOnce();
    expect(screen.getByLabelText("Email")).toHaveValue("");
  });

  it("should ask for the department only when department head is ticked", async () => {
    const { inviteStaff } = renderForm();

    expect(screen.queryByLabelText("Department")).not.toBeInTheDocument();
    await fillIn("head@demo.church", "Choir Head");
    await userEvent.click(screen.getByRole("checkbox", { name: "Department head" }));
    await userEvent.click(screen.getByRole("button", { name: "Send invite" }));

    expect(await screen.findByText("Choose the department they lead.")).toBeInTheDocument();
    expect(inviteStaff).not.toHaveBeenCalled();

    await chooseSelectOption(userEvent.setup(), screen.getByLabelText("Department"), "Choir");
    await userEvent.click(screen.getByRole("button", { name: "Send invite" }));

    expect(inviteStaff).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ["department_head"], departmentId: DEPARTMENT_ID }),
    );
  });

  it("should show inline errors and not submit an empty form", async () => {
    const { inviteStaff } = renderForm();

    await userEvent.click(screen.getByRole("button", { name: "Send invite" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter their full name.")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Roles" })).toHaveAccessibleDescription(
      "Choose at least one role.",
    );
    expect(inviteStaff).not.toHaveBeenCalled();
  });

  it("should show the plain message when the invite is refused", async () => {
    renderForm({
      ok: false,
      error: {
        code: "staff_already_exists",
        message: "Someone with this email already has an account.",
      },
    });

    await fillIn("taken@demo.church", "Taken Person");
    await userEvent.click(screen.getByRole("checkbox", { name: "Usher" }));
    await userEvent.click(screen.getByRole("button", { name: "Send invite" }));

    expect(
      await screen.findByText("Someone with this email already has an account."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("taken@demo.church");
  });
});

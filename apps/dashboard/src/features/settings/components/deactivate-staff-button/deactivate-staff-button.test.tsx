import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { ActionResult } from "@core/errors/app-error";
import { renderWithToaster } from "@test/render-with-toaster";

import { DeactivateStaffButton } from "./deactivate-staff-button";

const STAFF_ID = "s1";
const LAST_SUPER_ADMIN_MESSAGE =
  "You cannot remove or deactivate the last super admin. Make someone else a super admin first.";

// jsdom has no modal dialog support, so open and close only toggle the attribute here.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

function renderButton(result: ActionResult) {
  const deactivateStaff = vi.fn().mockResolvedValue(result);
  renderWithToaster(
    <DeactivateStaffButton
      staffId={STAFF_ID}
      fullName="Ama Mensah"
      deactivateStaff={deactivateStaff}
    />,
  );
  return { deactivateStaff };
}

async function openDialog() {
  await userEvent.click(screen.getByRole("button", { name: "Deactivate Ama Mensah" }));
  return screen.getByRole("dialog", { name: "Deactivate Ama Mensah?" });
}

describe("DeactivateStaffButton", () => {
  it("should ask for confirmation before deactivating", async () => {
    const { deactivateStaff } = renderButton({ ok: true, data: undefined });

    const dialog = await openDialog();

    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveAccessibleDescription(/signed out at once/);
    expect(deactivateStaff).not.toHaveBeenCalled();
  });

  it("should deactivate on confirm and close the dialog", async () => {
    const { deactivateStaff } = renderButton({ ok: true, data: undefined });

    const dialog = await openDialog();
    await userEvent.click(screen.getByRole("button", { name: "Deactivate" }));

    expect(deactivateStaff).toHaveBeenCalledWith({ staffId: STAFF_ID });
    expect(await screen.findByText("Ama Mensah deactivated")).toBeInTheDocument();
    expect(dialog).not.toHaveAttribute("open");
  });

  it("should do nothing when cancelled", async () => {
    const { deactivateStaff } = renderButton({ ok: true, data: undefined });

    const dialog = await openDialog();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(dialog).not.toHaveAttribute("open");
    expect(deactivateStaff).not.toHaveBeenCalled();
  });

  it("should keep the dialog open and explain a refusal", async () => {
    renderButton({
      ok: false,
      error: { code: "staff_last_super_admin", message: LAST_SUPER_ADMIN_MESSAGE },
    });

    const dialog = await openDialog();
    await userEvent.click(screen.getByRole("button", { name: "Deactivate" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(LAST_SUPER_ADMIN_MESSAGE);
    expect(dialog).toHaveAttribute("open");
  });
});

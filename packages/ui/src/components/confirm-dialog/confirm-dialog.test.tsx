import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { ConfirmDialog, type ConfirmDialogProps } from "./confirm-dialog";

// jsdom has no modal dialog support, so open and close only toggle the attribute here.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

function renderDialog(overrides: Partial<ConfirmDialogProps> = {}) {
  const props: ConfirmDialogProps = {
    isOpen: true,
    title: "Deactivate Ama?",
    description: "They are signed out at once.",
    confirmLabel: "Deactivate",
    pendingLabel: "Deactivating",
    cancelLabel: "Cancel",
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
  const view = render(<ConfirmDialog {...props} />);
  return { props, view };
}

describe("ConfirmDialog", () => {
  it("should open as a dialog named by its title and described by its text", () => {
    renderDialog();

    const dialog = screen.getByRole("dialog", { name: "Deactivate Ama?" });
    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveAccessibleDescription("They are signed out at once.");
  });

  it("should call onConfirm and onCancel from its buttons", async () => {
    const { props } = renderDialog();

    await userEvent.click(screen.getByRole("button", { name: "Deactivate" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(props.onConfirm).toHaveBeenCalledTimes(1);
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it("should cancel on Escape unless the action is running", () => {
    const { props, view } = renderDialog();

    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(props.onCancel).toHaveBeenCalledTimes(1);

    view.rerender(<ConfirmDialog {...props} isPending />);
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it("should show the pending label, disable both buttons and show an error", () => {
    renderDialog({ isPending: true, error: "You cannot deactivate the last super admin." });

    expect(screen.getByRole("button", { name: "Deactivating" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("last super admin");
  });

  it("should close when isOpen turns false", () => {
    const { props, view } = renderDialog();

    view.rerender(<ConfirmDialog {...props} isOpen={false} />);

    expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
  });

  it("should stay closed when rendered closed", () => {
    renderDialog({ isOpen: false });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("should show extra content such as a reason field under the description", () => {
    renderDialog({ children: <label htmlFor="reason">Reason</label> });

    expect(screen.getByRole("dialog")).toHaveTextContent("Reason");
  });
});

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { use, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { dismissAllToasts, showToast } from "#helpers/toast-store";
import { DialogPortalContext } from "#primitives/dialog/dialog-portal-context";
import { Toaster } from "#primitives/toast/toaster";

import { Dialog } from "./dialog";

type DialogHarnessProps = {
  onClose?: () => void;
  description?: string;
};

function PortalTarget() {
  const portalContainer = use(DialogPortalContext);
  return <p>{portalContainer?.tagName ?? "body"}</p>;
}

function DialogHarness({ onClose, description }: DialogHarnessProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        Invite staff
      </button>
      <Dialog
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          onClose?.();
        }}
        title="Invite a staff member"
        description={description}
        closeLabel="Close"
      >
        <PortalTarget />
      </Dialog>
    </>
  );
}

function dialogElement(): HTMLDialogElement {
  const dialog = screen.getByRole("dialog", { hidden: true });
  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The dialog is not a dialog element");
  }
  return dialog;
}

afterEach(() => {
  dismissAllToasts();
});

describe("Dialog", () => {
  it("should stay closed until it is opened", () => {
    render(<DialogHarness />);

    expect(dialogElement().open).toBe(false);
  });

  it("should open named by its title and described by its description", async () => {
    render(<DialogHarness description="They get an email." />);

    await userEvent.click(screen.getByRole("button", { name: "Invite staff" }));

    expect(dialogElement().open).toBe(true);
    const dialog = screen.getByRole("dialog", { name: "Invite a staff member" });
    expect(dialog).toHaveAccessibleDescription("They get an email.");
  });

  it("should have no description when none is given", async () => {
    render(<DialogHarness />);

    await userEvent.click(screen.getByRole("button", { name: "Invite staff" }));

    expect(dialogElement()).not.toHaveAttribute("aria-describedby");
  });

  it("should give popups inside it the dialog as their portal container", async () => {
    render(<DialogHarness />);

    await userEvent.click(screen.getByRole("button", { name: "Invite staff" }));

    expect(screen.getByText("DIALOG")).toBeInTheDocument();
  });

  it("should close, report it and return focus to the trigger when the close button is pressed", async () => {
    const handleClose = vi.fn();
    render(<DialogHarness onClose={handleClose} />);
    const trigger = screen.getByRole("button", { name: "Invite staff" });
    await userEvent.click(trigger);

    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(dialogElement().open).toBe(false);
    expect(handleClose).toHaveBeenCalledOnce();
    expect(trigger).toHaveFocus();
  });

  it("should close when the backdrop is clicked but not when the content is", async () => {
    render(<DialogHarness />);
    await userEvent.click(screen.getByRole("button", { name: "Invite staff" }));

    fireEvent.click(screen.getByRole("heading", { name: "Invite a staff member" }));
    expect(dialogElement().open).toBe(true);

    fireEvent.click(dialogElement());
    expect(dialogElement().open).toBe(false);
  });

  it("should show toasts inside itself while open under a Toaster", async () => {
    render(
      <Toaster regionLabel="Notifications" dismissLabel="Dismiss">
        <DialogHarness />
      </Toaster>,
    );
    expect(screen.getAllByRole("region", { name: "Notifications" })).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "Invite staff" }));
    act(() => {
      showToast("Role added");
    });

    const regions = screen.getAllByRole("region", { name: "Notifications" });
    expect(regions).toHaveLength(2);
    const dialogRegion = within(dialogElement()).getByRole("region", { name: "Notifications" });
    expect(within(dialogRegion).getByText("Role added")).toBeInTheDocument();
  });

  it("should stay open when a dialog nested inside it closes", () => {
    const handleClose = vi.fn();
    render(
      <Dialog isOpen onClose={handleClose} title="Demo Admin" closeLabel="Close">
        <dialog aria-label="Confirm" open>
          <p>Are you sure?</p>
        </dialog>
      </Dialog>,
    );

    screen.getByRole("dialog", { name: "Confirm" }).dispatchEvent(new Event("close"));

    expect(handleClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Demo Admin" })).toHaveAttribute("open");
  });

  it("should animate with transform and opacity only, using the motion tokens", () => {
    render(<DialogHarness />);

    expect(dialogElement()).toHaveClass(
      "transition-presence",
      "ease-out",
      "md:duration-dialog-enter",
      "md:not-open:motion-safe:scale-95",
    );
  });
});

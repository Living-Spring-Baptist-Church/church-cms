import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Sheet } from "./sheet";

type SheetHarnessProps = {
  onClose?: () => void;
};

function SheetHarness({ onClose }: SheetHarnessProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        More
      </button>
      <Sheet
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          onClose?.();
        }}
        title="More"
        closeLabel="Close"
      >
        <a href="/settings">Settings</a>
      </Sheet>
    </>
  );
}

function sheetDialog(): HTMLDialogElement {
  const dialog = screen.getByRole("dialog", { hidden: true });
  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The sheet is not a dialog element");
  }
  return dialog;
}

describe("Sheet", () => {
  it("should stay closed until it is opened", () => {
    render(<SheetHarness />);

    expect(sheetDialog().open).toBe(false);
  });

  it("should open as a dialog named by its title when the trigger is pressed", async () => {
    render(<SheetHarness />);

    await userEvent.click(screen.getByRole("button", { name: "More" }));

    expect(sheetDialog().open).toBe(true);
    expect(screen.getByRole("dialog", { name: "More" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Settings" })).toBeInTheDocument();
  });

  it("should close, report it and return focus to the trigger when the close button is pressed", async () => {
    const handleClose = vi.fn();
    render(<SheetHarness onClose={handleClose} />);
    const trigger = screen.getByRole("button", { name: "More" });
    await userEvent.click(trigger);

    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(sheetDialog().open).toBe(false);
    expect(handleClose).toHaveBeenCalledOnce();
    expect(trigger).toHaveFocus();
  });

  it("should close when the backdrop is clicked but not when the content is", async () => {
    render(<SheetHarness />);
    await userEvent.click(screen.getByRole("button", { name: "More" }));

    fireEvent.click(screen.getByRole("heading", { name: "More" }));
    expect(sheetDialog().open).toBe(true);

    fireEvent.click(sheetDialog());
    expect(sheetDialog().open).toBe(false);
  });

  it("should close and report it when the parent sets isOpen to false", () => {
    const handleClose = vi.fn();
    const { rerender } = render(
      <Sheet isOpen onClose={handleClose} title="More" closeLabel="Close">
        <p>Body</p>
      </Sheet>,
    );
    expect(sheetDialog().open).toBe(true);

    rerender(
      <Sheet isOpen={false} onClose={handleClose} title="More" closeLabel="Close">
        <p>Body</p>
      </Sheet>,
    );

    expect(sheetDialog().open).toBe(false);
    expect(handleClose).toHaveBeenCalledOnce();
  });

  it("should slide with transform and opacity only, using the motion tokens", () => {
    render(<SheetHarness />);

    expect(sheetDialog()).toHaveClass(
      "transition-presence",
      "duration-sheet",
      "ease-out",
      "not-open:motion-safe:translate-y-full",
    );
  });
});

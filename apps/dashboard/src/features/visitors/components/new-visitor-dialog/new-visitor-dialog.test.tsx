import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { CreateVisitorAction } from "@core/types/visitors.types";
import { renderWithToaster } from "@test/render-with-toaster";

import { NewVisitorDialog } from "./new-visitor-dialog";

const mocks = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));

const NEW_VISITOR_ID = "40000000-0000-4000-8000-000000000951";
const CONSENT = "They agreed to the church keeping these details";

async function openAndFill(createVisitor: CreateVisitorAction) {
  renderWithToaster(<NewVisitorDialog createVisitor={createVisitor} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "New visitor" }));
  await user.type(screen.getByLabelText("First name"), "Yaw");
  await user.type(screen.getByLabelText("Last name"), "Ofori");
  return user;
}

describe("NewVisitorDialog", () => {
  it("should open the quick form with consent not ticked", async () => {
    renderWithToaster(<NewVisitorDialog createVisitor={vi.fn<CreateVisitorAction>()} />);

    await userEvent.setup().click(screen.getByRole("button", { name: "New visitor" }));

    expect(screen.getByRole("dialog", { name: "New visitor" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: CONSENT })).not.toBeChecked();
    expect(screen.getByText(/Use Register child for children/)).toBeInTheDocument();
  });

  it("should refuse to register without consent", async () => {
    const createVisitor = vi.fn<CreateVisitorAction>();
    const user = await openAndFill(createVisitor);

    await user.click(screen.getByRole("button", { name: "Register visitor" }));

    expect(await screen.findByText("Record their consent before saving.")).toBeInTheDocument();
    expect(createVisitor).not.toHaveBeenCalled();
  });

  it("should register, announce it and open the new profile", async () => {
    const createVisitor = vi
      .fn<CreateVisitorAction>()
      .mockResolvedValue({ ok: true, data: NEW_VISITOR_ID });
    const user = await openAndFill(createVisitor);

    await user.type(screen.getByLabelText("How they heard about us"), "A friend");
    await user.click(screen.getByRole("checkbox", { name: CONSENT }));
    await user.click(screen.getByRole("button", { name: "Register visitor" }));

    await waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith(`/members/${NEW_VISITOR_ID}`);
    });
    expect(createVisitor).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: "Yaw", howHeard: "A friend", consentGiven: true }),
    );
    // The open dialog shows the toast inside itself as well as in the page's toast region.
    expect(await screen.findAllByText("Yaw Ofori registered as a visitor")).not.toHaveLength(0);
  });

  it("should show a plain error when the save fails", async () => {
    const createVisitor = vi.fn<CreateVisitorAction>().mockResolvedValue({
      ok: false,
      error: { code: "forbidden", message: "You do not have permission to do that." },
    });
    const user = await openAndFill(createVisitor);

    await user.click(screen.getByRole("checkbox", { name: CONSENT }));
    await user.click(screen.getByRole("button", { name: "Register visitor" }));

    expect(await screen.findByText("You do not have permission to do that.")).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });
});

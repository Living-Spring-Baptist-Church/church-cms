import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { MemberProfileTabActions } from "@core/types/member-profile.types";
import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";
import { renderWithToaster } from "@test/render-with-toaster";

import { PastoralNoteButton } from "./pastoral-note-button";

type AddPastoralNote = MemberProfileTabActions["addPastoralNote"];

describe("PastoralNoteButton", () => {
  it("should add the note from the modal and show a toast", async () => {
    const addPastoralNote = vi
      .fn<AddPastoralNote>()
      .mockResolvedValue({ ok: true, data: undefined });
    renderWithToaster(
      <PastoralNoteButton
        memberId={FAKE_MEMBER_ID}
        fullName="Abena Quaye"
        addPastoralNote={addPastoralNote}
      />,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Add note" }));
    const dialog = screen.getByRole("dialog", { name: "Add pastoral note" });
    await user.type(within(dialog).getByLabelText("Note"), "Visited the family");
    await user.click(within(dialog).getByRole("button", { name: "Save note" }));

    await waitFor(() => {
      expect(addPastoralNote).toHaveBeenCalledWith({
        memberId: FAKE_MEMBER_ID,
        note: { body: "Visited the family" },
      });
    });
    expect(await screen.findByText("Note about Abena Quaye saved")).toBeInTheDocument();
  });

  it("should ask for the note before saving", async () => {
    const addPastoralNote = vi.fn<AddPastoralNote>();
    renderWithToaster(
      <PastoralNoteButton
        memberId={FAKE_MEMBER_ID}
        fullName="Abena Quaye"
        addPastoralNote={addPastoralNote}
      />,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Add note" }));
    await user.click(screen.getByRole("button", { name: "Save note" }));

    expect(await screen.findByText("Write the note first.")).toBeInTheDocument();
    expect(addPastoralNote).not.toHaveBeenCalled();
  });
});

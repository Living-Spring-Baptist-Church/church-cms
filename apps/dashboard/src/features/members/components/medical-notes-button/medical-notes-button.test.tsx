import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { MemberProfileTabActions } from "@core/types/member-profile.types";
import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";
import { renderWithToaster } from "@test/render-with-toaster";

import { MedicalNotesButton } from "./medical-notes-button";

type SaveMedicalNotes = MemberProfileTabActions["saveMedicalNotes"];

function renderButton(saveMedicalNotes: SaveMedicalNotes) {
  renderWithToaster(
    <MedicalNotesButton
      memberId={FAKE_MEMBER_ID}
      fullName="Abena Quaye"
      initialValues={{ allergies: "Peanuts", medicalNotes: "" }}
      saveMedicalNotes={saveMedicalNotes}
    />,
  );
}

describe("MedicalNotesButton", () => {
  it("should save both notes from the modal and show a toast", async () => {
    const saveMedicalNotes = vi
      .fn<SaveMedicalNotes>()
      .mockResolvedValue({ ok: true, data: undefined });
    renderButton(saveMedicalNotes);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Edit medical notes" }));
    const dialog = screen.getByRole("dialog", { name: "Medical notes" });
    expect(within(dialog).getByLabelText("Allergies")).toHaveValue("Peanuts");
    await user.type(within(dialog).getByLabelText("Medical notes"), "Asthma inhaler");
    await user.click(within(dialog).getByRole("button", { name: "Save notes" }));

    await waitFor(() => {
      expect(saveMedicalNotes).toHaveBeenCalledWith({
        memberId: FAKE_MEMBER_ID,
        notes: { allergies: "Peanuts", medicalNotes: "Asthma inhaler" },
      });
    });
    expect(await screen.findByText("Medical notes of Abena Quaye saved")).toBeInTheDocument();
  });

  it("should show the plain error when the save is refused", async () => {
    const saveMedicalNotes = vi.fn<SaveMedicalNotes>().mockResolvedValue({
      ok: false,
      error: { code: "forbidden", message: "You do not have permission to do that." },
    });
    renderButton(saveMedicalNotes);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Edit medical notes" }));
    await user.click(screen.getByRole("button", { name: "Save notes" }));

    expect(await screen.findByText("You do not have permission to do that.")).toBeInTheDocument();
  });

  it("should reset the fields when closed", async () => {
    renderButton(vi.fn<SaveMedicalNotes>());
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Edit medical notes" }));
    await user.type(screen.getByLabelText("Allergies"), " and dust");
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "Edit medical notes" }));

    expect(screen.getByLabelText("Allergies")).toHaveValue("Peanuts");
  });
});

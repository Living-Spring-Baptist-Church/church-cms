import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { MemberProfileTabActions } from "@core/types/member-profile.types";
import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";
import { renderWithToaster } from "@test/render-with-toaster";

import { MemberPhotoRemoveButton } from "./member-photo-remove-button";

type RemovePhoto = MemberProfileTabActions["removePhoto"];

describe("MemberPhotoRemoveButton", () => {
  it("should remove the photo after confirming and show a toast", async () => {
    const removePhoto = vi.fn<RemovePhoto>().mockResolvedValue({ ok: true, data: undefined });
    renderWithToaster(
      <MemberPhotoRemoveButton
        memberId={FAKE_MEMBER_ID}
        fullName="Abena Quaye"
        removePhoto={removePhoto}
      />,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(
      screen.getByRole("dialog", { name: "Remove the photo of Abena Quaye?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove" }));

    await waitFor(() => {
      expect(removePhoto).toHaveBeenCalledWith({ memberId: FAKE_MEMBER_ID });
    });
    expect(await screen.findByText("Photo of Abena Quaye removed")).toBeInTheDocument();
  });

  it("should keep the photo when cancelled", async () => {
    const removePhoto = vi.fn<RemovePhoto>();
    renderWithToaster(
      <MemberPhotoRemoveButton
        memberId={FAKE_MEMBER_ID}
        fullName="Abena Quaye"
        removePhoto={removePhoto}
      />,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Remove photo" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(removePhoto).not.toHaveBeenCalled();
  });
});

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { MemberProfileTabActions } from "@core/types/member-profile.types";
import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";
import { renderWithToaster } from "@test/render-with-toaster";

import { MemberPhotoUploadButton } from "./member-photo-upload-button";

type UploadPhoto = MemberProfileTabActions["uploadPhoto"];

function renderButton(uploadPhoto: UploadPhoto, hasPhoto = false) {
  renderWithToaster(
    <MemberPhotoUploadButton
      memberId={FAKE_MEMBER_ID}
      fullName="Abena Quaye"
      hasPhoto={hasPhoto}
      uploadPhoto={uploadPhoto}
    />,
  );
}

describe("MemberPhotoUploadButton", () => {
  it("should upload the chosen photo with the member id and show a toast", async () => {
    const uploadPhoto = vi.fn<UploadPhoto>().mockResolvedValue({ ok: true, data: undefined });
    renderButton(uploadPhoto);
    const user = userEvent.setup();
    const photo = new File(["png"], "me.png", { type: "image/png" });

    await user.click(screen.getByRole("button", { name: "Add photo" }));
    const dialog = screen.getByRole("dialog", { name: "Profile photo" });
    await user.upload(within(dialog).getByLabelText("Photo"), photo);
    await user.click(within(dialog).getByRole("button", { name: "Save photo" }));

    await waitFor(() => {
      expect(uploadPhoto).toHaveBeenCalledOnce();
    });
    const sent = uploadPhoto.mock.calls[0]?.[0];
    expect(sent?.get("memberId")).toBe(FAKE_MEMBER_ID);
    expect(sent?.get("photo")).toBeInstanceOf(File);
    expect(await screen.findByText("Photo of Abena Quaye saved")).toBeInTheDocument();
  });

  it("should say Change photo when there is one, and refuse a save without a file", async () => {
    const uploadPhoto = vi.fn<UploadPhoto>();
    renderButton(uploadPhoto, true);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Change photo" }));
    await user.click(screen.getByRole("button", { name: "Save photo" }));

    expect(await screen.findByText("Choose a photo.")).toBeInTheDocument();
    expect(uploadPhoto).not.toHaveBeenCalled();
  });
});

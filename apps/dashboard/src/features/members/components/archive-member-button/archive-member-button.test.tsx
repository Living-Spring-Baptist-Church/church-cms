import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ArchiveMemberAction } from "@core/types/members.types";
import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";
import { renderWithToaster } from "@test/render-with-toaster";

import { ArchiveMemberButton } from "./archive-member-button";

function renderButton(archiveMember: ArchiveMemberAction) {
  renderWithToaster(
    <ArchiveMemberButton
      memberId={FAKE_MEMBER_ID}
      fullName="Abena Quaye"
      archiveMember={archiveMember}
    />,
  );
  return userEvent.setup();
}

describe("ArchiveMemberButton", () => {
  it("should ask for a reason before archiving", async () => {
    const archiveMember = vi
      .fn<ArchiveMemberAction>()
      .mockResolvedValue({ ok: true, data: undefined });
    const user = renderButton(archiveMember);

    await user.click(screen.getByRole("button", { name: "Archive" }));
    expect(screen.getByRole("dialog", { name: "Archive Abena Quaye?" })).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Archive" })[1] as HTMLElement);

    expect(await screen.findByText("Enter a reason.")).toBeInTheDocument();
    expect(archiveMember).not.toHaveBeenCalled();
  });

  it("should archive with the reason and close", async () => {
    const archiveMember = vi
      .fn<ArchiveMemberAction>()
      .mockResolvedValue({ ok: true, data: undefined });
    const user = renderButton(archiveMember);

    await user.click(screen.getByRole("button", { name: "Archive" }));
    await user.type(screen.getByLabelText("Reason"), "Moved away");
    await user.click(screen.getAllByRole("button", { name: "Archive" })[1] as HTMLElement);

    await waitFor(() => {
      expect(archiveMember).toHaveBeenCalledWith({
        memberId: FAKE_MEMBER_ID,
        reason: "Moved away",
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(await screen.findByText("Abena Quaye archived")).toBeInTheDocument();
  });

  it("should show the plain error and keep the dialog open when archiving fails", async () => {
    const archiveMember = vi.fn<ArchiveMemberAction>().mockResolvedValue({
      ok: false,
      error: { code: "forbidden", message: "You do not have permission to do that." },
    });
    const user = renderButton(archiveMember);

    await user.click(screen.getByRole("button", { name: "Archive" }));
    await user.type(screen.getByLabelText("Reason"), "Moved away");
    await user.click(screen.getAllByRole("button", { name: "Archive" })[1] as HTMLElement);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You do not have permission to do that.",
    );
  });

  it("should clear the reason when cancelled", async () => {
    const user = renderButton(vi.fn<ArchiveMemberAction>());

    await user.click(screen.getByRole("button", { name: "Archive" }));
    await user.type(screen.getByLabelText("Reason"), "Typo");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Archive" }));

    expect(screen.getByLabelText("Reason")).toHaveValue("");
  });
});

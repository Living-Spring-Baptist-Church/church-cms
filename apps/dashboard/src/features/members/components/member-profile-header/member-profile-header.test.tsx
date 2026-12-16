import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ArchiveMemberAction, RestoreMemberAction } from "@core/types/members.types";
import { buildMemberProfile, FAKE_MEMBER_ID } from "@test/member-profile-fakes";
import { renderWithToaster } from "@test/render-with-toaster";

import { MemberProfileHeader } from "./member-profile-header";

type HeaderOptions = {
  readonly isArchived?: boolean;
  readonly canWrite?: boolean;
  readonly canRestore?: boolean;
  readonly restoreMember?: RestoreMemberAction;
};

function renderHeader({
  isArchived = false,
  canWrite = true,
  canRestore = false,
  restoreMember = vi.fn<RestoreMemberAction>(),
}: HeaderOptions = {}) {
  renderWithToaster(
    <MemberProfileHeader
      profile={buildMemberProfile({ isArchived, archiveReason: isArchived ? "Moved away" : null })}
      canWrite={canWrite}
      canRestore={canRestore}
      archiveMember={vi.fn<ArchiveMemberAction>()}
      restoreMember={restoreMember}
    />,
  );
}

describe("MemberProfileHeader", () => {
  it("should name the member and offer Edit and Archive to a writer", () => {
    renderHeader();

    expect(screen.getByRole("heading", { level: 1, name: "Abena Quaye" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      `/members/${FAKE_MEMBER_ID}/edit`,
    );
    expect(screen.getByRole("button", { name: "Archive" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to members" })).toHaveAttribute(
      "href",
      "/members",
    );
  });

  it("should hide every write action from a read-only role", () => {
    renderHeader({ canWrite: false });

    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
  });

  it("should show actions from other features to a read-only role, such as Convert for a pastor", () => {
    renderWithToaster(
      <MemberProfileHeader
        profile={buildMemberProfile({ status: "visitor" })}
        canWrite={false}
        canRestore={false}
        archiveMember={vi.fn<ArchiveMemberAction>()}
        restoreMember={vi.fn<RestoreMemberAction>()}
        extraActions={<button type="button">Convert to member</button>}
      />,
    );

    expect(screen.getByRole("button", { name: "Convert to member" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("should show the archive reason and no Restore for a secretary", () => {
    renderHeader({ isArchived: true });

    expect(screen.getByText("This record is archived")).toBeInTheDocument();
    expect(screen.getByText("Reason: Moved away")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restore" })).not.toBeInTheDocument();
  });

  it("should restore for a super admin and confirm it in a toast", async () => {
    const restoreMember = vi.fn<RestoreMemberAction>().mockResolvedValue({
      ok: true,
      data: undefined,
    });
    renderHeader({ isArchived: true, canRestore: true, restoreMember });

    await userEvent.click(screen.getByRole("button", { name: "Restore" }));

    expect(
      await screen.findByText(`${buildMemberProfile().fullName} restored`),
    ).toBeInTheDocument();
  });

  it("should let a super admin restore, and show a refusal plainly", async () => {
    const restoreMember = vi.fn<RestoreMemberAction>().mockResolvedValue({
      ok: false,
      error: { code: "forbidden", message: "You do not have permission to do that." },
    });
    renderHeader({ isArchived: true, canRestore: true, restoreMember });

    await userEvent.click(screen.getByRole("button", { name: "Restore" }));

    await waitFor(() => {
      expect(restoreMember).toHaveBeenCalledWith({ memberId: FAKE_MEMBER_ID });
    });
    expect(await screen.findByText("You do not have permission to do that.")).toBeInTheDocument();
  });
});

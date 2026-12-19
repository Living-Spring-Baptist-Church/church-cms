import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { refreshMock } = vi.hoisted(() => ({ refreshMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

import { createAppError } from "@core/errors/app-error";
import type { ContentPermissions } from "@core/types/content.types";

import { ContentWorkflowBar } from "./content-workflow-bar";

const NO_PERMISSIONS: ContentPermissions = {
  canEditDraft: false,
  canSubmit: false,
  canApprove: false,
  canPublish: false,
  canApproveAndPublish: false,
  canReturnToDraft: false,
  canArchive: false,
  needsApprovalNotice: false,
};

describe("ContentWorkflowBar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should render nothing when no action or notice applies", () => {
    const { container } = render(
      <ContentWorkflowBar
        itemId="item-1"
        permissions={NO_PERMISSIONS}
        transitionStatus={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("should call transitionStatus and refresh on approve and publish", async () => {
    const transitionStatus = vi.fn().mockResolvedValue({ ok: true, data: { status: "published" } });
    render(
      <ContentWorkflowBar
        itemId="item-1"
        permissions={{
          ...NO_PERMISSIONS,
          canApprove: true,
          canApproveAndPublish: true,
          canReturnToDraft: true,
        }}
        transitionStatus={transitionStatus}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Approve and publish" }));

    await waitFor(() => {
      expect(transitionStatus).toHaveBeenCalledWith({ itemId: "item-1", action: "publish" });
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it("should show approval notice and inline error message on failed transition", async () => {
    const transitionStatus = vi.fn().mockResolvedValue({
      ok: false,
      error: createAppError("content_not_approved", "denied"),
    });
    render(
      <ContentWorkflowBar
        itemId="item-1"
        permissions={{ ...NO_PERMISSIONS, canPublish: true, needsApprovalNotice: true }}
        transitionStatus={transitionStatus}
      />,
    );

    expect(
      screen.getByText(
        "Waiting for a pastor or super admin to approve this item before publishing.",
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    expect(
      await screen.findByText(
        "A pastor or super admin must approve this item before it can be published.",
      ),
    ).toBeInTheDocument();
  });

  it("should confirm before archiving", async () => {
    const transitionStatus = vi.fn().mockResolvedValue({ ok: true, data: { status: "archived" } });
    render(
      <ContentWorkflowBar
        itemId="item-1"
        permissions={{ ...NO_PERMISSIONS, canArchive: true }}
        transitionStatus={transitionStatus}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    fireEvent.click(screen.getByRole("button", { name: "Archive item" }));

    await waitFor(() => {
      expect(transitionStatus).toHaveBeenCalledWith({ itemId: "item-1", action: "archive" });
    });
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SaveFollowUpAction } from "@core/types/visitors.types";

import { VisitorFollowUps } from "./visitor-follow-ups";

const VISITOR_ID = "40000000-0000-4000-8000-000000000950";
const EMPTY = { ok: true, data: { rows: [], nextCursor: null } } as const;

function renderSection(
  canAdd: boolean,
  followUps: Parameters<typeof VisitorFollowUps>[0]["followUps"],
) {
  render(
    <VisitorFollowUps
      memberId={VISITOR_ID}
      visitorName="Yaw Ofori"
      followUps={followUps}
      canAdd={canAdd}
      assignees={[]}
      saveFollowUp={vi.fn<SaveFollowUpAction>()}
    />,
  );
}

describe("VisitorFollowUps", () => {
  it("should offer Add follow-up and say there are none yet for an open visitor", () => {
    renderSection(true, EMPTY);

    expect(screen.getByRole("region", { name: "Follow-ups" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add follow-up" })).toBeInTheDocument();
    expect(screen.getByText("No follow-ups for this visitor yet.")).toBeInTheDocument();
  });

  it("should not offer Add follow-up once the person is a member", () => {
    renderSection(false, EMPTY);

    expect(screen.queryByRole("button", { name: "Add follow-up" })).not.toBeInTheDocument();
  });

  it("should show a plain error with a retry link when the follow-ups fail", () => {
    renderSection(true, {
      ok: false,
      error: { code: "network", message: "Check your connection.", technicalDetail: "x" },
    });

    expect(screen.getByText("Check your connection.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute(
      "href",
      `/members/${VISITOR_ID}`,
    );
  });
});

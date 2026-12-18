import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";

import { MemberProfileTabs } from "./member-profile-tabs";

const mocks = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "activity", label: "Activity" },
];

describe("MemberProfileTabs", () => {
  it("should show the open tab's content and put the chosen tab in the URL", async () => {
    render(
      <MemberProfileTabs memberId={FAKE_MEMBER_ID} tabs={TABS} selectedTab="overview">
        <p>Overview content</p>
      </MemberProfileTabs>,
    );

    expect(screen.getByRole("tabpanel", { name: "Overview" })).toHaveTextContent(
      "Overview content",
    );
    await userEvent.click(screen.getByRole("tab", { name: "Activity" }));

    expect(mocks.push).toHaveBeenCalledWith(`/members/${FAKE_MEMBER_ID}?tab=activity`, {
      scroll: false,
    });
  });

  it("should ignore a tab id it does not know", async () => {
    mocks.push.mockClear();
    render(
      <MemberProfileTabs
        memberId={FAKE_MEMBER_ID}
        tabs={[...TABS, { id: "unknown", label: "Unknown" }]}
        selectedTab="overview"
      >
        <p>Overview content</p>
      </MemberProfileTabs>,
    );

    await userEvent.click(screen.getByRole("tab", { name: "Unknown" }));

    expect(mocks.push).not.toHaveBeenCalled();
  });
});

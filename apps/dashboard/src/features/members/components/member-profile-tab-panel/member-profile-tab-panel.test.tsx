import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import type { MemberProfileTabContent } from "@core/types/member-profile.types";
import {
  buildMemberProfile,
  buildMemberProfileExtras,
  FAKE_MEMBER_ID,
} from "@test/member-profile-fakes";

import { MemberProfileTabPanel, type MemberProfileTabPanelProps } from "./member-profile-tab-panel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const FAILED = { ok: false as const, error: createAppError("network", "offline") };
const NO_PERMISSIONS = {
  canWriteDetails: false,
  canWriteMedicalNotes: false,
  canAddPastoralNotes: false,
};
const ACTIONS = {
  saveMedicalNotes: vi.fn(),
  addPastoralNote: vi.fn(),
  uploadPhoto: vi.fn(),
  removePhoto: vi.fn(),
  saveFollowUp: vi.fn(),
};

function renderPanel(
  content: MemberProfileTabContent,
  overrides: Partial<MemberProfileTabPanelProps> = {},
) {
  render(
    <MemberProfileTabPanel
      profile={buildMemberProfile()}
      extras={buildMemberProfileExtras()}
      content={content}
      after={null}
      permissions={NO_PERMISSIONS}
      actions={ACTIONS}
      timeZone="Africa/Accra"
      {...overrides}
    />,
  );
}

describe("MemberProfileTabPanel", () => {
  it("should show the overview without edit controls for a reader", () => {
    renderPanel({ tab: "overview", photoUrl: null });

    expect(screen.getByRole("heading", { name: "Personal details" })).toBeInTheDocument();
    expect(screen.getByText("Maame Abena", { selector: "p" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit profile details" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add photo" })).not.toBeInTheDocument();
  });

  it("should give writers Edit profile details, Change photo and Remove photo", () => {
    renderPanel(
      { tab: "overview", photoUrl: "https://example.org/photo.png" },
      {
        permissions: { ...NO_PERMISSIONS, canWriteDetails: true },
        extras: buildMemberProfileExtras({ photoPath: `${FAKE_MEMBER_ID}/a.png` }),
      },
    );

    expect(screen.getByRole("link", { name: "Edit profile details" })).toHaveAttribute(
      "href",
      `/members/${FAKE_MEMBER_ID}/edit/details`,
    );
    expect(screen.getByRole("img", { name: "Photo of Abena Quaye" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change photo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove photo" })).toBeInTheDocument();
  });

  it("should flag extra details that could not load", () => {
    renderPanel({ tab: "contact" }, { extras: null });

    expect(screen.getByText(/Some profile details could not load/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Emergency contact" })).toBeInTheDocument();
  });

  it("should show church life with no follow-ups for other roles", () => {
    renderPanel({ tab: "church", followUps: null });

    expect(screen.getByRole("heading", { name: "Faith journey" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Follow-ups" })).not.toBeInTheDocument();
  });

  it("should show attendance and the giving placeholder", () => {
    renderPanel({ tab: "attendance" });
    expect(screen.getByRole("heading", { name: "Recent attendance" })).toBeInTheDocument();
    expect(screen.getByText(/13 December 2026 at 08:05/)).toBeInTheDocument();
  });

  it("should say Giving is coming soon", () => {
    renderPanel({ tab: "giving" });
    expect(screen.getByText(/Coming soon/)).toBeInTheDocument();
  });

  it("should show an empty medical tab with Edit for a writer", () => {
    renderPanel(
      { tab: "medical", medicalNotes: { ok: true, data: null } },
      { permissions: { ...NO_PERMISSIONS, canWriteMedicalNotes: true } },
    );

    expect(screen.getByText("No allergies or medical notes recorded.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit medical notes" })).toBeInTheDocument();
  });

  it("should show recorded medical notes", () => {
    renderPanel({
      tab: "medical",
      medicalNotes: {
        ok: true,
        data: { allergies: "Peanuts", medicalNotes: null, updatedAt: "2026-12-01T10:00:00Z" },
      },
    });

    expect(screen.getByText("Peanuts")).toBeInTheDocument();
    expect(screen.getByText(/Last updated/)).toBeInTheDocument();
  });

  it.each<MemberProfileTabContent>([
    { tab: "medical", medicalNotes: FAILED },
    { tab: "pastoral", pastoralNotes: FAILED },
    { tab: "activity", activity: FAILED },
  ])("should show the error state with a retry link for $tab", (content) => {
    renderPanel(content);

    expect(
      screen.getByRole("heading", { name: "This section could not load" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute(
      "href",
      `/members/${FAKE_MEMBER_ID}?tab=${content.tab}`,
    );
  });

  it("should list pastoral notes with Add note for the pastor and an older page link", () => {
    renderPanel(
      {
        tab: "pastoral",
        pastoralNotes: {
          ok: true,
          data: {
            entries: [
              {
                id: "n1",
                body: "Prayed together",
                createdAt: "2026-12-01T10:00:00Z",
                authorName: null,
              },
            ],
            nextCursor: "c2",
          },
        },
      },
      { permissions: { ...NO_PERMISSIONS, canAddPastoralNotes: true }, after: "c1" },
    );

    expect(screen.getByText("Prayed together")).toBeInTheDocument();
    expect(screen.getByText(/Unknown author/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add note" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Older" })).toHaveAttribute(
      "href",
      `/members/${FAKE_MEMBER_ID}?tab=pastoral&after=c2`,
    );
    expect(screen.getByRole("link", { name: "Back to newest" })).toHaveAttribute(
      "href",
      `/members/${FAKE_MEMBER_ID}?tab=pastoral`,
    );
  });

  it("should show empty pastoral notes without pages", () => {
    renderPanel({
      tab: "pastoral",
      pastoralNotes: { ok: true, data: { entries: [], nextCursor: null } },
    });

    expect(screen.getByText("No pastoral notes yet. Add the first one.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add note" })).not.toBeInTheDocument();
  });

  it("should list activity as a table, or say there is none", () => {
    renderPanel({
      tab: "activity",
      activity: {
        ok: true,
        data: {
          entries: [
            {
              id: "1",
              action: "UPDATE",
              actorName: null,
              occurredAt: "2026-12-02T09:00:00Z",
              changedFields: ["phone"],
            },
          ],
          nextCursor: null,
        },
      },
    });

    expect(screen.getByRole("table", { name: /Changes to this record/ })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Changed phone" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "System" })).toBeInTheDocument();
  });

  it("should say when there is no activity", () => {
    renderPanel({
      tab: "activity",
      activity: { ok: true, data: { entries: [], nextCursor: null } },
    });

    expect(screen.getByText("No changes recorded yet.")).toBeInTheDocument();
  });

  it("should show the staff account, or nothing without one", () => {
    renderPanel({
      tab: "account",
      staffAccount: {
        id: "s1",
        fullName: "Abena Quaye",
        email: "abena@example.org",
        status: "active",
        lastSignInAt: null,
        roles: [],
      },
    });

    expect(screen.getByRole("heading", { name: "Staff account" })).toBeInTheDocument();
    expect(screen.getByText("abena@example.org")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manage in staff settings" })).toHaveAttribute(
      "href",
      "/settings/staff",
    );
  });
});

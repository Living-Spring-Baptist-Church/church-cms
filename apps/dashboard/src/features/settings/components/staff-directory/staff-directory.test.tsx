import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { StaffMember, StaffRoleActions } from "@core/types/staff.types";

import { StaffDirectory } from "./staff-directory";

const ACTIONS: StaffRoleActions = {
  grantRole: vi.fn(),
  revokeRole: vi.fn(),
  deactivateStaff: vi.fn(),
};

const ACTIVE_ADMIN: StaffMember = {
  id: "s1",
  fullName: "Demo Admin",
  email: "admin@demo.church",
  status: "active",
  lastSignInAt: "2026-12-01T09:30:00Z",
  roles: [{ id: "r1", role: "super_admin", departmentId: null, departmentName: null }],
};

const INVITED_HEAD: StaffMember = {
  id: "s2",
  fullName: "Choir Head",
  email: null,
  status: "invited",
  lastSignInAt: null,
  roles: [{ id: "r2", role: "department_head", departmentId: "d1", departmentName: "Choir" }],
};

const DEACTIVATED_USHER: StaffMember = {
  id: "s3",
  fullName: "Former Usher",
  email: "usher@demo.church",
  status: "deactivated",
  lastSignInAt: "2026-11-01T08:00:00Z",
  roles: [{ id: "r3", role: "usher", departmentId: null, departmentName: null }],
};

function renderDirectory(staffMembers: readonly StaffMember[]) {
  render(<StaffDirectory staffMembers={staffMembers} departments={[]} actions={ACTIONS} />);
}

function tableRowFor(fullName: string) {
  const table = screen.getByRole("table", { name: "Staff accounts with their roles and status" });
  const nameCell = within(table).getByRole("rowheader", { name: fullName });
  const row = nameCell.closest("tr");
  if (row === null) {
    throw new Error(`No table row for ${fullName}`);
  }
  return within(row);
}

function cardFor(fullName: string) {
  return within(screen.getByRole("article", { name: fullName }));
}

async function openDetails(fullName: string) {
  const table = screen.getByRole("table");
  const trigger = within(table).getByRole("button", { name: fullName });
  await userEvent.click(trigger);
  return { trigger, details: within(screen.getByRole("dialog", { name: fullName })) };
}

describe("StaffDirectory", () => {
  it("should show the empty state when there are no staff accounts", () => {
    renderDirectory([]);

    expect(screen.getByText(/No staff accounts yet/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("should list each account in the table with email, roles, department, status and last sign-in", () => {
    renderDirectory([ACTIVE_ADMIN, INVITED_HEAD]);

    const admin = tableRowFor("Demo Admin");
    expect(admin.getByText("admin@demo.church")).toBeInTheDocument();
    expect(admin.getByText("Super admin")).toBeInTheDocument();
    expect(admin.getByText("None")).toBeInTheDocument();
    expect(admin.getByText("Active")).toBeInTheDocument();
    expect(admin.getByText(/1 Dec 2026/)).toBeInTheDocument();

    const head = tableRowFor("Choir Head");
    expect(head.getByText("Email not available")).toBeInTheDocument();
    expect(head.getByText("Department head")).toBeInTheDocument();
    expect(head.getByText("Choir")).toBeInTheDocument();
    expect(head.getByText("Invite not accepted yet")).toBeInTheDocument();
    expect(head.getByText("Never")).toBeInTheDocument();
  });

  it("should show the same details as cards for phones", () => {
    renderDirectory([INVITED_HEAD]);

    const card = cardFor("Choir Head");
    expect(card.getByText("Email not available")).toBeInTheDocument();
    expect(card.getByText("Choir")).toBeInTheDocument();
    expect(card.getByText("Invite not accepted yet")).toBeInTheDocument();
    expect(card.getByRole("button", { name: "Choir Head" })).toHaveAttribute(
      "aria-haspopup",
      "dialog",
    );
  });

  it("should open the details with role changes and deactivation for an active account", async () => {
    renderDirectory([ACTIVE_ADMIN, INVITED_HEAD]);

    const { details } = await openDetails("Demo Admin");

    expect(details.getByText("admin@demo.church")).toBeInTheDocument();
    expect(
      details.getByRole("button", { name: "Remove Super admin from Demo Admin" }),
    ).toBeInTheDocument();
    expect(details.getByLabelText("Add a role")).toBeInTheDocument();
    expect(details.getByRole("button", { name: "Deactivate Demo Admin" })).toBeInTheDocument();
  });

  it("should open the details from a card too", async () => {
    renderDirectory([INVITED_HEAD]);

    await userEvent.click(cardFor("Choir Head").getByRole("button", { name: "Choir Head" }));

    const details = within(screen.getByRole("dialog", { name: "Choir Head" }));
    expect(details.getByText("Department head, Choir")).toBeInTheDocument();
  });

  it("should show a deactivated account read only, with its record kept", async () => {
    renderDirectory([DEACTIVATED_USHER]);

    const { details } = await openDetails("Former Usher");

    expect(details.getByText("Deactivated")).toBeInTheDocument();
    expect(details.getAllByText("Usher").length).toBeGreaterThan(0);
    expect(details.queryByRole("button", { name: /Remove|Deactivate/ })).not.toBeInTheDocument();
    expect(details.queryByLabelText("Add a role")).not.toBeInTheDocument();
  });

  it("should close the details and return focus to the name that opened them", async () => {
    renderDirectory([ACTIVE_ADMIN]);
    const { trigger } = await openDetails("Demo Admin");

    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog", { name: "Demo Admin" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("should say when an account has no roles", async () => {
    renderDirectory([{ ...ACTIVE_ADMIN, roles: [] }]);

    const { details } = await openDetails("Demo Admin");

    expect(details.getAllByText("No roles").length).toBeGreaterThan(0);
  });
});

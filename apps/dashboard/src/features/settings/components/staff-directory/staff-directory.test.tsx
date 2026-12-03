import { render, screen, within } from "@testing-library/react";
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
  roles: [{ id: "r1", role: "super_admin", departmentId: null, departmentName: null }],
};

const INVITED_HEAD: StaffMember = {
  id: "s2",
  fullName: "Choir Head",
  email: null,
  status: "invited",
  roles: [{ id: "r2", role: "department_head", departmentId: "d1", departmentName: "Choir" }],
};

const DEACTIVATED_USHER: StaffMember = {
  id: "s3",
  fullName: "Former Usher",
  email: "usher@demo.church",
  status: "deactivated",
  roles: [{ id: "r3", role: "usher", departmentId: null, departmentName: null }],
};

function renderDirectory(staffMembers: readonly StaffMember[]) {
  render(<StaffDirectory staffMembers={staffMembers} departments={[]} actions={ACTIONS} />);
}

function cardFor(fullName: string) {
  return screen.getByRole("article", { name: fullName });
}

describe("StaffDirectory", () => {
  it("should show the empty state when there are no staff accounts", () => {
    renderDirectory([]);

    expect(screen.getByText(/No staff accounts yet/)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("should list each staff member with email, status and roles", () => {
    renderDirectory([ACTIVE_ADMIN, INVITED_HEAD]);

    const admin = within(cardFor("Demo Admin"));
    expect(admin.getByText("admin@demo.church")).toBeInTheDocument();
    expect(admin.getByText("Active")).toBeInTheDocument();
    expect(admin.getByText("Super admin")).toBeInTheDocument();

    const head = within(cardFor("Choir Head"));
    expect(head.getByText("Email not available")).toBeInTheDocument();
    expect(head.getByText("Invite not accepted yet")).toBeInTheDocument();
    expect(head.getByText("Department head, Choir")).toBeInTheDocument();
  });

  it("should offer role changes and deactivation for an active account", () => {
    renderDirectory([ACTIVE_ADMIN]);

    const admin = within(cardFor("Demo Admin"));
    expect(
      admin.getByRole("button", { name: "Remove Super admin from Demo Admin" }),
    ).toBeInTheDocument();
    expect(admin.getByLabelText("Add a role")).toBeInTheDocument();
    expect(admin.getByRole("button", { name: "Deactivate Demo Admin" })).toBeInTheDocument();
  });

  it("should show a deactivated account read only, with its record kept", () => {
    renderDirectory([DEACTIVATED_USHER]);

    const usher = within(cardFor("Former Usher"));
    expect(usher.getByText("Deactivated")).toBeInTheDocument();
    expect(usher.getByText("Usher")).toBeInTheDocument();
    expect(usher.queryByRole("button")).not.toBeInTheDocument();
    expect(usher.queryByLabelText("Add a role")).not.toBeInTheDocument();
  });

  it("should say when an account has no roles", () => {
    renderDirectory([{ ...ACTIVE_ADMIN, roles: [] }]);

    expect(within(cardFor("Demo Admin")).getByText("No roles")).toBeInTheDocument();
  });
});

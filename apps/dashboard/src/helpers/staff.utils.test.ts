import { describe, expect, it } from "vitest";

import { STAFF_ROLES } from "@core/auth/roles";

import {
  determineStaffStatus,
  formatRoleLabels,
  rolesAvailableToAdd,
  toStaffMember,
} from "./staff.utils";

describe("determineStaffStatus", () => {
  it("should call a signed in active account active", () => {
    expect(determineStaffStatus({ isActive: true, lastSignInAt: "2026-11-01T08:00:00Z" })).toBe(
      "active",
    );
  });

  it("should call an active account that never signed in invited", () => {
    expect(determineStaffStatus({ isActive: true, lastSignInAt: null })).toBe("invited");
  });

  it("should call an inactive account deactivated whether or not it signed in", () => {
    expect(determineStaffStatus({ isActive: false, lastSignInAt: null })).toBe("deactivated");
    expect(determineStaffStatus({ isActive: false, lastSignInAt: "2026-11-01T08:00:00Z" })).toBe(
      "deactivated",
    );
  });
});

describe("toStaffMember", () => {
  it("should map roles with their department and drop unknown roles", () => {
    const member = toStaffMember({
      id: "s1",
      fullName: "Demo Head",
      isActive: true,
      email: "head@demo.church",
      lastSignInAt: null,
      staffRolesCollection: {
        edges: [
          {
            node: {
              id: "r1",
              role: "department_head",
              departmentId: "d1",
              department: { id: "d1", name: "Choir" },
            },
          },
          { node: { id: "r2", role: "usher", departmentId: null, department: null } },
          {
            node: { id: "r3", role: "wizard" as "usher", departmentId: null, department: null },
          },
        ],
      },
    });

    expect(member).toEqual({
      id: "s1",
      fullName: "Demo Head",
      email: "head@demo.church",
      status: "invited",
      roles: [
        { id: "r1", role: "department_head", departmentId: "d1", departmentName: "Choir" },
        { id: "r2", role: "usher", departmentId: null, departmentName: null },
      ],
    });
  });

  it("should treat a missing role collection as no roles", () => {
    const member = toStaffMember({
      id: "s1",
      fullName: "A",
      isActive: false,
      email: null,
      lastSignInAt: null,
      staffRolesCollection: null,
    });

    expect(member.roles).toEqual([]);
    expect(member.status).toBe("deactivated");
  });
});

describe("rolesAvailableToAdd", () => {
  it("should offer every role to someone with none", () => {
    expect(rolesAvailableToAdd([])).toHaveLength(STAFF_ROLES.length);
  });

  it("should hide held roles but keep department head for another department", () => {
    const available = rolesAvailableToAdd([
      { id: "r1", role: "usher", departmentId: null, departmentName: null },
      { id: "r2", role: "department_head", departmentId: "d1", departmentName: "Choir" },
    ]);

    expect(available).not.toContain("usher");
    expect(available).toContain("department_head");
    expect(available).toContain("pastor");
  });
});

describe("formatRoleLabels", () => {
  it("should show a single role by its display label", () => {
    expect(formatRoleLabels(["super_admin"])).toBe("Super admin");
  });

  it("should join several roles on one line in the order held", () => {
    expect(formatRoleLabels(["secretary", "usher"])).toBe("Secretary, Usher");
  });

  it("should be empty when no roles are held", () => {
    expect(formatRoleLabels([])).toBe("");
  });
});

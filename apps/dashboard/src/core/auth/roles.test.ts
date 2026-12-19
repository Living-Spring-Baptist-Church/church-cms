import { describe, expect, it } from "vitest";

import {
  ARCHIVED_MEMBER_ROLES,
  CONTENT_APPROVE_ROLES,
  CONTENT_EDIT_ROLES,
  FINANCE_ROLES,
  MEMBER_LIST_ROLES,
  filterByRoles,
  hasRole,
  type StaffRoleName,
} from "./roles";

describe("hasRole", () => {
  it("should be true when a held role is in the allowed list", () => {
    expect(hasRole(["usher", "secretary"], ["secretary"])).toBe(true);
  });

  it("should be false when no held role is in the allowed list", () => {
    expect(hasRole(["usher"], ["pastor", "treasurer"])).toBe(false);
  });

  it("should be false for a staff member with no roles", () => {
    expect(hasRole([], ["usher"])).toBe(false);
  });
});

describe("FINANCE_ROLES", () => {
  it("should allow the pastor, the treasurer and the super admin to see finance", () => {
    expect(FINANCE_ROLES).toEqual(["super_admin", "pastor", "treasurer"]);
  });
});

describe("MEMBER_LIST_ROLES", () => {
  it("should let leadership, the office, department heads and area leaders open the member list", () => {
    expect(MEMBER_LIST_ROLES).toEqual([
      "super_admin",
      "pastor",
      "secretary",
      "department_head",
      "area_leader",
    ]);
  });

  it("should keep the usher, the treasurer and the content editor off the member list", () => {
    expect(hasRole(["usher", "treasurer", "content_editor"], MEMBER_LIST_ROLES)).toBe(false);
  });
});

describe("ARCHIVED_MEMBER_ROLES", () => {
  it("should offer archived records only to the roles the database lets read them", () => {
    expect(ARCHIVED_MEMBER_ROLES).toEqual(["super_admin", "pastor", "secretary"]);
    expect(hasRole(["department_head", "area_leader"], ARCHIVED_MEMBER_ROLES)).toBe(false);
  });
});

describe("CONTENT_EDIT_ROLES and CONTENT_APPROVE_ROLES", () => {
  it("should allow only content roles to edit and only pastor or super admin to approve", () => {
    expect(CONTENT_EDIT_ROLES).toEqual(["super_admin", "pastor", "secretary", "content_editor"]);
    expect(CONTENT_APPROVE_ROLES).toEqual(["super_admin", "pastor"]);
    expect(hasRole(["department_head", "usher", "treasurer"], CONTENT_EDIT_ROLES)).toBe(false);
    expect(hasRole(["secretary", "content_editor"], CONTENT_APPROVE_ROLES)).toBe(false);
  });
});

describe("filterByRoles", () => {
  const ENTRIES: readonly {
    readonly id: string;
    readonly allowedRoles: readonly StaffRoleName[];
  }[] = [
    { id: "everyone", allowedRoles: ["usher", "pastor"] },
    { id: "leaders", allowedRoles: ["pastor"] },
    { id: "admins", allowedRoles: ["super_admin"] },
  ];

  it("should keep only the entries that a held role may use", () => {
    expect(filterByRoles(ENTRIES, ["usher"]).map((entry) => entry.id)).toEqual(["everyone"]);
  });

  it("should keep every entry that any of several held roles may use", () => {
    expect(filterByRoles(ENTRIES, ["usher", "super_admin"]).map((entry) => entry.id)).toEqual([
      "everyone",
      "admins",
    ]);
  });

  it("should keep nothing when the staff member holds no role", () => {
    expect(filterByRoles(ENTRIES, [])).toEqual([]);
  });
});

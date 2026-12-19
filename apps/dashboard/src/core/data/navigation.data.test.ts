import { describe, expect, it } from "vitest";

import { filterByRoles, type StaffRoleName } from "@core/auth/roles";

import { NAVIGATION_MODULES } from "./navigation.data";

const LBC_53_MODULE_IDS = ["groups", "check-in", "events", "volunteers", "forms"];

function moduleIdsFor(roles: readonly StaffRoleName[]): readonly string[] {
  return filterByRoles(NAVIGATION_MODULES, roles).map((module) => module.id);
}

describe("NAVIGATION_MODULES", () => {
  it("should list the modules in menu order", () => {
    expect(NAVIGATION_MODULES.map((module) => module.id)).toEqual([
      "dashboard",
      "members",
      "groups",
      "attendance",
      "check-in",
      "events",
      "programs",
      "volunteers",
      "follow-ups",
      "finance",
      "messaging",
      "forms",
      "content",
      "reports",
      "audit",
      "settings",
    ]);
  });

  it("should give every module its own id and icon", () => {
    const ids = NAVIGATION_MODULES.map((module) => module.id);
    const icons = NAVIGATION_MODULES.map((module) => module.icon);

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it("should keep the five unbuilt LBC-53 modules unavailable, so none of them is a link yet", () => {
    const newModules = NAVIGATION_MODULES.filter((module) => LBC_53_MODULE_IDS.includes(module.id));

    expect(newModules).toHaveLength(LBC_53_MODULE_IDS.length);
    expect(newModules.every((module) => !module.isAvailable)).toBe(true);
  });

  it("should make follow-ups a link for visitor care roles only (LBC-29)", () => {
    const followUps = NAVIGATION_MODULES.find((module) => module.id === "follow-ups");

    expect(followUps?.isAvailable).toBe(true);
    expect(moduleIdsFor(["department_head"])).not.toContain("follow-ups");
    expect(moduleIdsFor(["pastor"])).toContain("follow-ups");
  });

  it("should make the members module a link now that the member list is built", () => {
    const membersModule = NAVIGATION_MODULES.find((module) => module.id === "members");

    expect(membersModule?.isAvailable).toBe(true);
  });

  it("should make the attendance module a link now that headcount recording is built (LBC-32)", () => {
    const attendanceModule = NAVIGATION_MODULES.find((module) => module.id === "attendance");

    expect(attendanceModule?.isAvailable).toBe(true);
  });

  it("should show an usher the Dashboard, attendance and check-in only, not the member list", () => {
    expect(moduleIdsFor(["usher"])).toEqual(["dashboard", "attendance", "check-in"]);
  });

  it("should show an area leader the Dashboard and the member list only", () => {
    expect(moduleIdsFor(["area_leader"])).toEqual(["dashboard", "members"]);
  });

  it("should show a treasurer the Dashboard, finance and reports, but not attendance or the member list", () => {
    expect(moduleIdsFor(["treasurer"])).toEqual(["dashboard", "finance", "reports"]);
  });

  it("should show a secretary every module except finance, audit trail and settings", () => {
    expect(moduleIdsFor(["secretary"])).toEqual([
      "dashboard",
      "members",
      "groups",
      "attendance",
      "check-in",
      "events",
      "programs",
      "volunteers",
      "follow-ups",
      "messaging",
      "forms",
      "content",
      "reports",
    ]);
  });

  it("should show a pastor every module except settings", () => {
    expect(moduleIdsFor(["pastor"])).not.toContain("settings");
    expect(moduleIdsFor(["pastor"])).toContain("audit");
    expect(moduleIdsFor(["pastor"])).toContain("finance");
    expect(moduleIdsFor(["pastor"])).toEqual(expect.arrayContaining(LBC_53_MODULE_IDS));
  });

  it("should show a super admin every module", () => {
    expect(moduleIdsFor(["super_admin"])).toEqual(NAVIGATION_MODULES.map((module) => module.id));
  });

  it("should show a content editor the Dashboard, events and content only", () => {
    expect(moduleIdsFor(["content_editor"])).toEqual(["dashboard", "events", "content"]);
  });

  it("should show a department head the modules for their own department, not finance or audit", () => {
    expect(moduleIdsFor(["department_head"])).not.toContain("finance");
    expect(moduleIdsFor(["department_head"])).not.toContain("audit");
    expect(moduleIdsFor(["department_head"])).toContain("programs");
    expect(moduleIdsFor(["department_head"])).toContain("groups");
    expect(moduleIdsFor(["department_head"])).toContain("members");
  });

  it("should show a staff member holding several roles every module any of those roles may use", () => {
    expect(moduleIdsFor(["usher", "treasurer"])).toEqual([
      "dashboard",
      "attendance",
      "check-in",
      "finance",
      "reports",
    ]);
  });
});

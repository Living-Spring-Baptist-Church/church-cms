import { describe, expect, it } from "vitest";

import type { NavigationModule } from "@core/types/navigation.types";

import { isRouteActive, splitTabBarModules } from "./navigation.utils";

function buildModules(count: number): readonly NavigationModule[] {
  return Array.from({ length: count }, (_unused, index) => ({
    id: `module-${String(index)}`,
    label: `Module ${String(index)}`,
    href: `/module-${String(index)}`,
    icon: "house",
    isAvailable: false,
    allowedRoles: ["usher"],
  }));
}

describe("isRouteActive", () => {
  it("should mark a module current on its own route", () => {
    expect(isRouteActive("/members", "/members")).toBe(true);
  });

  it("should mark a module current on a page under its route", () => {
    expect(isRouteActive("/members/new", "/members")).toBe(true);
  });

  it("should not mark a module current for a route that only shares its start", () => {
    expect(isRouteActive("/membership", "/members")).toBe(false);
  });

  it("should mark the overview current only on the home route", () => {
    expect(isRouteActive("/", "/")).toBe(true);
    expect(isRouteActive("/members", "/")).toBe(false);
  });
});

describe("splitTabBarModules", () => {
  it("should put the first four modules in the tab bar and the rest in the More sheet", () => {
    const { primary, overflow } = splitTabBarModules(buildModules(7));

    expect(primary.map((module) => module.id)).toEqual([
      "module-0",
      "module-1",
      "module-2",
      "module-3",
    ]);
    expect(overflow.map((module) => module.id)).toEqual(["module-4", "module-5", "module-6"]);
  });

  it("should leave the More sheet without modules when the role has four or fewer", () => {
    const { primary, overflow } = splitTabBarModules(buildModules(2));

    expect(primary).toHaveLength(2);
    expect(overflow).toEqual([]);
  });

  it("should return two empty lists when the role may use no module", () => {
    expect(splitTabBarModules([])).toEqual({ primary: [], overflow: [] });
  });

  it("should honour a custom limit", () => {
    expect(splitTabBarModules(buildModules(3), 1).overflow).toHaveLength(2);
  });
});

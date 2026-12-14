import type { SeedStaffKey } from "./seed-staff";

/** The landing page title: its level one heading and its label in the main navigation. */
export const DASHBOARD_NAME = "Dashboard";

// What each seed role must see on the overview, from the PRD permission matrix (docs/prd.md) and
// OVR-01 / OVR-02, plus the LBC-53 modules with their provisional roles. Written out by hand on purpose, so the test does not reuse the app's own data.
export const ALL_MODULES = [
  DASHBOARD_NAME,
  "Members",
  "Groups",
  "Attendance",
  "Check-in",
  "Events",
  "Programs",
  "Volunteers",
  "Follow-ups",
  "Finance",
  "Messaging",
  "Forms",
  "Content",
  "Reports",
  "Audit trail",
  "Settings",
] as const;

export const ALL_CARDS = [
  "Last Sunday's attendance",
  "New visitors this month",
  "Month-to-date giving",
] as const;

export const ALL_QUICK_ACTIONS = ["Record attendance", "Record offering", "Add member"] as const;

export type RoleExpectation = {
  readonly modules: readonly (typeof ALL_MODULES)[number][];
  readonly cards: readonly (typeof ALL_CARDS)[number][];
  readonly quickActions: readonly (typeof ALL_QUICK_ACTIONS)[number][];
  readonly roleLabel: string;
};

export const ROLE_EXPECTATIONS: Readonly<Record<SeedStaffKey, RoleExpectation>> = {
  usher: {
    roleLabel: "Usher",
    modules: [DASHBOARD_NAME, "Attendance", "Check-in"],
    cards: ["Last Sunday's attendance"],
    quickActions: ["Record attendance"],
  },
  secretary: {
    roleLabel: "Secretary",
    modules: [
      DASHBOARD_NAME,
      "Members",
      "Groups",
      "Attendance",
      "Check-in",
      "Events",
      "Programs",
      "Volunteers",
      "Follow-ups",
      "Messaging",
      "Forms",
      "Content",
      "Reports",
    ],
    cards: ["Last Sunday's attendance", "New visitors this month"],
    quickActions: ["Record attendance", "Add member"],
  },
  pastor: {
    roleLabel: "Pastor",
    modules: [
      DASHBOARD_NAME,
      "Members",
      "Groups",
      "Attendance",
      "Check-in",
      "Events",
      "Programs",
      "Volunteers",
      "Follow-ups",
      "Finance",
      "Messaging",
      "Forms",
      "Content",
      "Reports",
      "Audit trail",
    ],
    cards: ["Last Sunday's attendance", "New visitors this month"],
    quickActions: [],
  },
  treasurer: {
    roleLabel: "Treasurer",
    modules: [DASHBOARD_NAME, "Finance", "Reports"],
    cards: [],
    quickActions: ["Record offering"],
  },
  departmentHead: {
    roleLabel: "Department head",
    modules: [
      DASHBOARD_NAME,
      "Members",
      "Groups",
      "Attendance",
      "Check-in",
      "Events",
      "Programs",
      "Volunteers",
      "Follow-ups",
      "Messaging",
      "Forms",
      "Content",
      "Reports",
    ],
    cards: [],
    quickActions: [],
  },
  contentEditor: {
    roleLabel: "Content editor",
    modules: [DASHBOARD_NAME, "Events", "Content"],
    cards: [],
    quickActions: [],
  },
  areaLeader: {
    roleLabel: "Area leader",
    modules: [DASHBOARD_NAME, "Members"],
    cards: [],
    quickActions: [],
  },
};

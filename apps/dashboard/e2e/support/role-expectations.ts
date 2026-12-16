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

// "New visitors this month" stays here, though no role expects it, so the tests fail if the old card ever
// shows a second visitor number beside "First-time visitors this month" (LBC-61).
export const ALL_CARDS = [
  "Last Sunday's attendance",
  "Overdue follow-ups",
  "New visitors this month",
  "Month-to-date giving",
] as const;

/** OVR-01 member numbers and charts (LBC-61): shown to the roles that read members, null for the rest. */
export type MemberStatisticsExpectation = {
  /** The exact groups of the area chart for a role scoped to its own area, or null when not scoped. */
  readonly onlyAreas: readonly string[] | null;
  /** The exact groups of the auxiliary chart for a role scoped to its own department, or null. */
  readonly onlyAuxiliaries: readonly string[] | null;
};

const UNSCOPED_MEMBER_STATISTICS: MemberStatisticsExpectation = {
  onlyAreas: null,
  onlyAuxiliaries: null,
};

export const ALL_QUICK_ACTIONS = [
  "Record attendance",
  "Record offering",
  "Add member",
  "New visitor",
] as const;

/** Quick actions whose screen is not built yet: shown as disabled buttons with a note. */
export const UNBUILT_QUICK_ACTIONS: readonly (typeof ALL_QUICK_ACTIONS)[number][] = [
  "Record attendance",
  "Record offering",
];

export type RoleExpectation = {
  readonly modules: readonly (typeof ALL_MODULES)[number][];
  readonly cards: readonly (typeof ALL_CARDS)[number][];
  readonly quickActions: readonly (typeof ALL_QUICK_ACTIONS)[number][];
  readonly memberStatistics: MemberStatisticsExpectation | null;
  readonly roleLabel: string;
};

export const ROLE_EXPECTATIONS: Readonly<Record<SeedStaffKey, RoleExpectation>> = {
  usher: {
    roleLabel: "Usher",
    modules: [DASHBOARD_NAME, "Attendance", "Check-in"],
    cards: ["Last Sunday's attendance"],
    quickActions: ["Record attendance"],
    memberStatistics: null,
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
    cards: ["Last Sunday's attendance", "Overdue follow-ups"],
    quickActions: ["Record attendance", "Add member", "New visitor"],
    memberStatistics: UNSCOPED_MEMBER_STATISTICS,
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
    cards: ["Last Sunday's attendance", "Overdue follow-ups"],
    quickActions: [],
    memberStatistics: UNSCOPED_MEMBER_STATISTICS,
  },
  treasurer: {
    roleLabel: "Treasurer",
    modules: [DASHBOARD_NAME, "Finance", "Reports"],
    cards: [],
    quickActions: ["Record offering"],
    memberStatistics: null,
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
      "Messaging",
      "Forms",
      "Content",
      "Reports",
    ],
    cards: [],
    quickActions: [],
    // The seed department head leads the Choir, so the auxiliary chart shows the Choir alone.
    memberStatistics: { onlyAreas: null, onlyAuxiliaries: ["Choir"] },
  },
  contentEditor: {
    roleLabel: "Content editor",
    modules: [DASHBOARD_NAME, "Events", "Content"],
    cards: [],
    quickActions: [],
    memberStatistics: null,
  },
  areaLeader: {
    roleLabel: "Area leader",
    modules: [DASHBOARD_NAME, "Members"],
    cards: [],
    quickActions: [],
    // The seed area leader leads the North Demo Area, so the area chart shows that area alone.
    memberStatistics: { onlyAreas: ["North Demo Area"], onlyAuxiliaries: null },
  },
};

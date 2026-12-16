import {
  FINANCE_ROLES,
  MEMBER_LIST_ROLES,
  STAFF_ROLES,
  SUPER_ADMIN_ROLES,
  VISITOR_CARE_ROLES,
  type StaffRoleName,
} from "@core/auth/roles";
import { SHELL_COPY } from "@core/copy/shell.copy";
import { ROUTES } from "@core/data/routes.data";
import type { NavigationModule } from "@core/types/navigation.types";

// Module access follows the PRD permission matrix (view or edit at least once per module). Members lists the
// roles that open the member list (MEMBER_LIST_ROLES); usher and treasurer see names only, on other screens.
// Follow-ups are visitor care (LBC-29). Groups, Check-in, Events, Volunteers and Forms (epic LBC-53) borrow the roles of the
// closest existing module until the PRD lists them.
const ATTENDANCE_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
  "usher",
  "department_head",
];
const DEPARTMENT_LEADER_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
  "department_head",
];
const REPORT_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "treasurer",
  "secretary",
  "department_head",
];
const CONTENT_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
  "department_head",
  "content_editor",
];
const LEADERSHIP_ROLES: readonly StaffRoleName[] = ["super_admin", "pastor"];

/** Every module in the sidebar, tab bar and More sheet, in menu order. `isAvailable` flips to true when its route is built. */
export const NAVIGATION_MODULES: readonly NavigationModule[] = [
  {
    id: "dashboard",
    label: SHELL_COPY.modules.dashboard,
    href: ROUTES.home,
    icon: "house",
    isAvailable: true,
    allowedRoles: STAFF_ROLES,
  },
  {
    id: "members",
    label: SHELL_COPY.modules.members,
    href: ROUTES.members,
    icon: "users",
    isAvailable: true,
    allowedRoles: MEMBER_LIST_ROLES,
  },
  {
    id: "groups",
    label: SHELL_COPY.modules.groups,
    href: ROUTES.groups,
    icon: "users-round",
    isAvailable: false,
    allowedRoles: DEPARTMENT_LEADER_ROLES,
  },
  {
    id: "attendance",
    label: SHELL_COPY.modules.attendance,
    href: ROUTES.attendance,
    icon: "clipboard-check",
    isAvailable: false,
    allowedRoles: ATTENDANCE_ROLES,
  },
  {
    id: "check-in",
    label: SHELL_COPY.modules.checkIn,
    href: ROUTES.checkIn,
    icon: "user-check",
    isAvailable: false,
    allowedRoles: ATTENDANCE_ROLES,
  },
  {
    id: "events",
    label: SHELL_COPY.modules.events,
    href: ROUTES.events,
    icon: "calendar-days",
    isAvailable: false,
    allowedRoles: CONTENT_ROLES,
  },
  {
    id: "programs",
    label: SHELL_COPY.modules.programs,
    href: ROUTES.programs,
    icon: "calendar-clock",
    isAvailable: false,
    allowedRoles: DEPARTMENT_LEADER_ROLES,
  },
  {
    id: "volunteers",
    label: SHELL_COPY.modules.volunteers,
    href: ROUTES.volunteers,
    icon: "hand-heart",
    isAvailable: false,
    allowedRoles: DEPARTMENT_LEADER_ROLES,
  },
  {
    id: "follow-ups",
    label: SHELL_COPY.modules.followUps,
    href: ROUTES.followUps,
    icon: "phone-call",
    isAvailable: true,
    allowedRoles: VISITOR_CARE_ROLES,
  },
  {
    id: "finance",
    label: SHELL_COPY.modules.finance,
    href: ROUTES.finance,
    icon: "wallet",
    isAvailable: false,
    allowedRoles: FINANCE_ROLES,
  },
  {
    id: "messaging",
    label: SHELL_COPY.modules.messaging,
    href: ROUTES.messaging,
    icon: "message-square",
    isAvailable: false,
    allowedRoles: DEPARTMENT_LEADER_ROLES,
  },
  {
    id: "forms",
    label: SHELL_COPY.modules.forms,
    href: ROUTES.forms,
    icon: "clipboard-list",
    isAvailable: false,
    allowedRoles: DEPARTMENT_LEADER_ROLES,
  },
  {
    id: "content",
    label: SHELL_COPY.modules.content,
    href: ROUTES.content,
    icon: "file-text",
    isAvailable: false,
    allowedRoles: CONTENT_ROLES,
  },
  {
    id: "reports",
    label: SHELL_COPY.modules.reports,
    href: ROUTES.reports,
    icon: "chart-column",
    isAvailable: false,
    allowedRoles: REPORT_ROLES,
  },
  {
    id: "audit",
    label: SHELL_COPY.modules.audit,
    href: ROUTES.audit,
    icon: "scroll-text",
    isAvailable: false,
    allowedRoles: LEADERSHIP_ROLES,
  },
  {
    id: "settings",
    label: SHELL_COPY.modules.settings,
    href: ROUTES.settingsStaff,
    icon: "settings",
    isAvailable: true,
    allowedRoles: SUPER_ADMIN_ROLES,
  },
];

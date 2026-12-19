export const STAFF_ROLES = [
  "super_admin",
  "pastor",
  "treasurer",
  "secretary",
  "usher",
  "department_head",
  "content_editor",
  "area_leader",
] as const;

export type StaffRoleName = (typeof STAFF_ROLES)[number];

/**
 * PRD NFR Authentication: these roles may not use the dashboard without two-factor. The database enforces the
 * same list in private.mfa_required_roles() (LBC-41): change both together.
 */
export const MFA_REQUIRED_ROLES: readonly StaffRoleName[] = ["super_admin", "pastor", "treasurer"];

export function isStaffRoleName(candidate: string): candidate is StaffRoleName {
  return STAFF_ROLES.some((roleName) => roleName === candidate);
}

export function hasRole(
  heldRoles: readonly StaffRoleName[],
  allowedRoles: readonly StaffRoleName[],
): boolean {
  return heldRoles.some((heldRole) => allowedRoles.includes(heldRole));
}

/** Roles that may see finance figures: the PRD matrix gives Offerings to super admin and pastor (view) and treasurer (edit). */
export const FINANCE_ROLES: readonly StaffRoleName[] = ["super_admin", "pastor", "treasurer"];

/** SET-02: only a super admin manages staff and settings. */
export const SUPER_ADMIN_ROLES: readonly StaffRoleName[] = ["super_admin"];

/**
 * MEM-04 (LBC-27): who opens the member list. Usher and treasurer hold names-only access through other screens
 * (member_names), and the database gives them an empty list, so the list is not theirs.
 */
export const MEMBER_LIST_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
  "department_head",
  "area_leader",
];

/** Roles whose RLS lets them read archived member records (MEM-05, LBC-42), so they get "Show archived". */
export const ARCHIVED_MEMBER_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
];

/**
 * MEM-01 and MEM-05 (LBC-28): who adds, edits and archives members. Matches private.can_manage_members(); the
 * database refuses everyone else with AUTH_FORBIDDEN. Restoring an archived member is SUPER_ADMIN_ROLES only.
 */
export const MEMBER_WRITE_ROLES: readonly StaffRoleName[] = ["super_admin", "secretary"];

/**
 * MEM-02 (LBC-29): who reads and manages visitor follow-ups and converts a visitor. Matches
 * private.visitor_care_roles(). Registering a visitor is MEMBER_WRITE_ROLES, like adding a member.
 */
export const VISITOR_CARE_ROLES: readonly StaffRoleName[] = ["super_admin", "pastor", "secretary"];

/** ATT-02 (LBC-32): who opens the attendance module (usability follows RLS for each role). */
export const ATTENDANCE_VIEW_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
  "usher",
  "department_head",
];

/** ATT-02 (LBC-31/32): who records headcounts. Matches private.can_record_attendance(). */
export const ATTENDANCE_RECORD_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "secretary",
  "usher",
];

/** LBC-43: office staff who may edit counts past the usher 7-day window. Matches private.is_office_staff(). */
export const ATTENDANCE_OFFICE_ROLES: readonly StaffRoleName[] = ["super_admin", "secretary"];

/** LBC-32 AC6: roles that see the recent services attendance list with totals. */
export const ATTENDANCE_LIST_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
  "department_head",
];

/** CNT-07 (LBC-33): roles that read, draft and submit public content. Matches private.can_edit_content(). */
export const CONTENT_EDIT_ROLES: readonly StaffRoleName[] = [
  "super_admin",
  "pastor",
  "secretary",
  "content_editor",
];

/** CNT-07 (LBC-33): roles that approve or unpublish public content. Matches private.can_approve_content(). */
export const CONTENT_APPROVE_ROLES: readonly StaffRoleName[] = ["super_admin", "pastor"];

/** The one role that is held for a department, so granting it needs a department. */
export const DEPARTMENT_SCOPED_ROLE: StaffRoleName = "department_head";

/** Keeps the entries that at least one held role may use. An empty list of held roles keeps nothing. */
export function filterByRoles<TEntry extends { readonly allowedRoles: readonly StaffRoleName[] }>(
  entries: readonly TEntry[],
  heldRoles: readonly StaffRoleName[],
): readonly TEntry[] {
  return entries.filter((entry) => hasRole(heldRoles, entry.allowedRoles));
}

export function requiresMfa(heldRoles: readonly StaffRoleName[]): boolean {
  return hasRole(heldRoles, MFA_REQUIRED_ROLES);
}

export type RoleHolder = {
  readonly roles: readonly StaffRoleName[];
  /** True when the database holds a role this app does not know yet. */
  readonly hasUnrecognisedRole: boolean;
};

/** Fails closed: a role the app does not know is treated as one that requires two-factor. */
export function profileRequiresMfa(holder: RoleHolder): boolean {
  return holder.hasUnrecognisedRole || requiresMfa(holder.roles);
}

/** A staff row with no role at all has no access, so it never reaches the dashboard. */
export function hasAnyRole(holder: RoleHolder): boolean {
  return holder.hasUnrecognisedRole || holder.roles.length > 0;
}

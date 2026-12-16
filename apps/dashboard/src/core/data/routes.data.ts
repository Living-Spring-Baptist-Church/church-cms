export const ROUTES = {
  home: "/",
  login: "/login",
  accountSecurity: "/account/security",
  /** Route handler that ends the session and returns to the login page. */
  sessionEnd: "/session/end",
  /** Where the invite email links to; the invitee chooses a password here (LBC-19). */
  acceptInvite: "/auth/accept-invite",
  members: "/members",
  membersNew: "/members/new",
  groups: "/groups",
  attendance: "/attendance",
  checkIn: "/check-in",
  events: "/events",
  programs: "/programs",
  volunteers: "/volunteers",
  /** Visitor follow-ups (LBC-29). */
  followUps: "/follow-ups",
  finance: "/finance",
  messaging: "/messaging",
  forms: "/forms",
  reports: "/reports",
  content: "/content",
  audit: "/audit",
  settings: "/settings",
  settingsStaff: "/settings/staff",
  settingsChurch: "/settings/church",
} as const;

/** The last segment of a member's edit page, /members/[id]/edit. */
export const MEMBER_EDIT_SEGMENT = "edit";

/** Reachable without a signed-in session. The login page decides what to show itself. */
export const PUBLIC_ROUTES: readonly string[] = [
  ROUTES.login,
  ROUTES.sessionEnd,
  ROUTES.acceptInvite,
];

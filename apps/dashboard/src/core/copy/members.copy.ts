import type { MemberStatus } from "@lbc/db/dashboard";

const MEMBER_STATUS_LABELS: Readonly<Record<MemberStatus, string>> = {
  active: "Active",
  visitor: "Visitor",
  inactive: "Inactive",
  transferred: "Transferred",
  deceased: "Deceased",
};

export const MEMBERS_COPY = {
  pageTitle: "Members",
  heading: "Members",
  description:
    "Members and visitors you can see, laid out like the area membership registration sheet.",
  search: {
    regionLabel: "Search and filter members",
    label: "Search",
    hint: "Name, phone (for example 024...) or membership number",
    placeholder: "Search members",
    submit: "Search",
    pending: "Loading results",
  },
  filters: {
    status: "Status",
    allStatuses: "All statuses",
    auxiliary: "Auxiliary",
    allAuxiliaries: "All auxiliaries",
    area: "Area",
    allAreas: "All areas",
    showArchived: "Show archived records",
    clearAll: "Clear search and filters",
    unlistedAuxiliary: "Auxiliary no longer listed",
    unlistedArea: "Area no longer listed",
    optionsUnavailable: "These choices could not load. Reload the page to try again.",
    moreAreas: (shownCount: number) => `Only the first ${String(shownCount)} areas are listed.`,
  },
  statusLabels: MEMBER_STATUS_LABELS,
  archived: "Archived",
  columns: {
    name: "Name",
    gender: "Gender",
    contact: "Contact number",
    membershipNumber: "Membership no.",
    auxiliary: "Auxiliary",
    area: "Area",
    status: "Status",
  },
  tableCaption: "Members and visitors, sorted by last name",
  tableScrollLabel: "Member list, scrolls sideways",
  resultsHeading: "Results",
  notRecorded: "Not recorded",
  noAuxiliary: "None",
  auxiliarySeparator: ", ",
  shownRows: (firstRow: number, lastRow: number, total: number) =>
    `Showing ${String(firstRow)} to ${String(lastRow)} of ${String(total)} ${total === 1 ? "entry" : "entries"}`,
  empty: "No members match your search and filters.",
  emptyWithoutFilters: "There are no members for you to see yet.",
  pagination: {
    navigation: "Member list pages",
    previous: "Previous",
    next: "Next",
    page: (page: number) => `Page ${String(page)}`,
    morePages: "More pages",
    pageSize: "Per page",
  },
  error: {
    title: "The member list could not load",
    retry: "Try again",
    restart: "Start again from the first page",
  },
} as const;

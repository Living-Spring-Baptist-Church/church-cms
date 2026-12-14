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
    rowNumber: "S/N",
    rowNumberSpoken: "Row number",
    rowNumberOf: (rowNumber: number) => `S/N ${String(rowNumber)}`,
    rowNumberSpokenOf: (rowNumber: number) => `Row number ${String(rowNumber)}`,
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
  shownRows: {
    found: (total: number) => (total === 1 ? "1 person found" : `${String(total)} people found`),
    range: (firstRow: number, lastRow: number) =>
      `Showing ${String(firstRow)} to ${String(lastRow)}`,
    rangeOfTotal: (firstRow: number, lastRow: number, total: number) =>
      `Showing ${String(firstRow)} to ${String(lastRow)} of ${String(total)}`,
  },
  empty: "No members match your search and filters.",
  emptyWithoutFilters: "There are no members for you to see yet.",
  emptyLaterPage: "No more members on this page. The list may have changed since it was opened.",
  pagination: {
    label: "Member list pages",
    previous: "Previous",
    next: "Next",
  },
  error: {
    title: "The member list could not load",
    retry: "Try again",
    restart: "Start again from the first page",
  },
} as const;

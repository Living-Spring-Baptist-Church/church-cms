import type { ListMembersQuery } from "@lbc/db/dashboard";

import type { MemberFilterOptions, MemberListRow } from "@core/types/members.types";

// Invented people only: these names, numbers and places belong to nobody.
type MemberListNode = NonNullable<ListMembersQuery["listMembers"]>["edges"][number]["node"];

export const FAKE_CHOIR_ID = "20000000-0000-4000-8000-000000000001";
export const FAKE_WMU_ID = "20000000-0000-4000-8000-000000000005";
export const FAKE_NORTH_AREA_ID = "70000000-0000-4000-8000-000000000001";

export function buildMemberNode(overrides: Partial<MemberListNode> = {}): MemberListNode {
  return {
    id: "40000000-0000-4000-8000-000000000101",
    firstName: "Akua",
    lastName: "Appiah",
    gender: "female",
    phone: "+233240000001",
    membershipNumber: "0001",
    status: "active",
    archivedAt: null,
    area: { id: FAKE_NORTH_AREA_ID, name: "North Demo Area" },
    memberDepartmentsCollection: {
      edges: [
        { node: { id: "link-1", department: { id: FAKE_CHOIR_ID, name: "Choir" } } },
        { node: { id: "link-2", department: { id: FAKE_WMU_ID, name: "WMU" } } },
      ],
    },
    ...overrides,
  };
}

export function buildMemberListRow(overrides: Partial<MemberListRow> = {}): MemberListRow {
  return {
    id: "40000000-0000-4000-8000-000000000101",
    rowNumber: 1,
    fullName: "Akua Appiah",
    gender: "female",
    phone: "+233240000001",
    membershipNumber: "0001",
    auxiliaries: ["Choir", "WMU"],
    areaName: "North Demo Area",
    status: "active",
    isArchived: false,
    ...overrides,
  };
}

export const FAKE_FILTER_OPTIONS: MemberFilterOptions = {
  departments: [
    { id: FAKE_CHOIR_ID, name: "Choir" },
    { id: FAKE_WMU_ID, name: "WMU" },
  ],
  areas: [{ id: FAKE_NORTH_AREA_ID, name: "North Demo Area" }],
  hasMoreAreas: false,
};

"use client";

import { useState } from "react";

import { EmptyState } from "@lbc/ui";

import { STAFF_COPY } from "@core/copy/staff.copy";
import type { DepartmentOption, StaffMember, StaffRoleActions } from "@core/types/staff.types";
import { StaffCardList } from "@features/settings/components/staff-card-list/staff-card-list";
import { StaffDetailsDialog } from "@features/settings/components/staff-details-dialog/staff-details-dialog";
import { StaffTable } from "@features/settings/components/staff-table/staff-table";

type StaffDirectoryProps = {
  staffMembers: readonly StaffMember[];
  departments: readonly DepartmentOption[];
  actions: StaffRoleActions;
};

/**
 * Every staff account (SET-02, super admin only): a table on wide screens and cards on phones. A name
 * opens that account's details; they follow the fresh data after each change.
 */
export function StaffDirectory({ staffMembers, departments, actions }: StaffDirectoryProps) {
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  if (staffMembers.length === 0) {
    return <EmptyState illustration="empty" message={STAFF_COPY.empty} />;
  }

  function openDetails(staffId: string) {
    setSelectedStaffId(staffId);
    setIsDetailsOpen(true);
  }

  const selectedStaffMember =
    staffMembers.find((staffMember) => staffMember.id === selectedStaffId) ?? null;
  return (
    <>
      <div className="hidden rounded-md border border-border bg-card lg:block">
        <StaffTable staffMembers={staffMembers} onOpenDetails={openDetails} />
      </div>
      <div className="lg:hidden">
        <StaffCardList staffMembers={staffMembers} onOpenDetails={openDetails} />
      </div>
      <StaffDetailsDialog
        staffMember={selectedStaffMember}
        isOpen={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false);
        }}
        departments={departments}
        actions={actions}
      />
    </>
  );
}

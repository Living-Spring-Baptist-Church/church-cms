"use client";

import { useState } from "react";

import { EmptyState } from "@lbc/ui";

import type { FollowUpAssignee, FollowUpRow, SaveFollowUpAction } from "@core/types/visitors.types";
import { FollowUpCardList } from "@features/visitors/components/follow-up-card-list/follow-up-card-list";
import { FollowUpDialog } from "@features/visitors/components/follow-up-dialog/follow-up-dialog";
import { FollowUpTable } from "@features/visitors/components/follow-up-table/follow-up-table";
import { toFollowUpFormValues } from "@helpers/visitors.utils";

type FollowUpListProps = {
  rows: readonly FollowUpRow[];
  showsVisitor: boolean;
  emptyMessage: string;
  assignees: readonly FollowUpAssignee[] | null;
  saveFollowUp: SaveFollowUpAction;
};

/** MEM-02: a table on wide screens and cards on phones. Edit opens the follow-up in a dialog. */
export function FollowUpList({
  rows,
  showsVisitor,
  emptyMessage,
  assignees,
  saveFollowUp,
}: FollowUpListProps) {
  const [editedId, setEditedId] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  if (rows.length === 0) {
    return <EmptyState variant="compact" message={emptyMessage} />;
  }

  function openEditor(followUpId: string) {
    setEditedId(followUpId);
    setIsDialogOpen(true);
  }

  const editedRow = rows.find((row) => row.id === editedId) ?? null;
  const listProps = { rows, showsVisitor, onEdit: openEditor };
  return (
    <>
      <div className="hidden rounded-md border border-border bg-card lg:block">
        <FollowUpTable {...listProps} />
      </div>
      <div className="lg:hidden">
        <FollowUpCardList {...listProps} />
      </div>
      <FollowUpDialog
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
        }}
        followUp={editedRow === null ? null : toFollowUpFormValues(editedRow)}
        visitorName={editedRow?.visitor.fullName ?? ""}
        assignees={assignees}
        saveFollowUp={saveFollowUp}
      />
    </>
  );
}

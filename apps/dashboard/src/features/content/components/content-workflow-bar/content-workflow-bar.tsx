"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert, Button, ConfirmDialog, showToast } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import type { ActionResult } from "@core/errors/app-error";
import type { TransitionContentInput } from "@core/schemas/content.schema";
import type {
  ContentPermissions,
  ContentStatus,
  ContentWorkflowAction,
} from "@core/types/content.types";
import { useFormAction } from "@helpers/use-form-action";

type ContentWorkflowBarProps = {
  itemId: string;
  permissions: ContentPermissions;
  transitionStatus: (
    input: TransitionContentInput,
  ) => Promise<ActionResult<{ readonly status: ContentStatus }>>;
};

const copy = CONTENT_COPY.workflow;

type WorkflowButtonConfig = {
  readonly action: ContentWorkflowAction;
  readonly label: string;
  readonly variant: "default" | "outline" | "destructive";
};

function getWorkflowButtons(permissions: ContentPermissions): readonly WorkflowButtonConfig[] {
  const buttons: WorkflowButtonConfig[] = [];
  if (permissions.canSubmit) {
    buttons.push({ action: "submit", label: copy.submit, variant: "default" });
  }
  if (permissions.canApprove) {
    buttons.push({ action: "approve", label: copy.approve, variant: "outline" });
  }
  if (permissions.canApproveAndPublish) {
    buttons.push({ action: "publish", label: copy.approveAndPublish, variant: "default" });
  } else if (permissions.canPublish) {
    buttons.push({ action: "publish", label: copy.publish, variant: "default" });
  }
  if (permissions.canReturnToDraft) {
    buttons.push({ action: "return_to_draft", label: copy.returnToDraft, variant: "outline" });
  }
  return buttons;
}

type WorkflowButtonRowProps = {
  buttons: readonly WorkflowButtonConfig[];
  canArchive: boolean;
  isPending: boolean;
  onTransition: (action: ContentWorkflowAction) => void;
  onRequestArchive: () => void;
};

function WorkflowButtonRow({
  buttons,
  canArchive,
  isPending,
  onTransition,
  onRequestArchive,
}: WorkflowButtonRowProps) {
  return (
    <div className="flex flex-wrap gap-3">
      {buttons.map((button) => (
        <Button
          key={`${button.action}-${button.label}`}
          type="button"
          variant={button.variant}
          disabled={isPending}
          aria-busy={isPending}
          onClick={() => {
            onTransition(button.action);
          }}
        >
          {isPending ? copy.working : button.label}
        </Button>
      ))}
      {canArchive ? (
        <Button type="button" variant="destructive" disabled={isPending} onClick={onRequestArchive}>
          {copy.archive}
        </Button>
      ) : null}
    </div>
  );
}

/** Workflow action bar matching the database transition rules and role permissions. */
export function ContentWorkflowBar({
  itemId,
  permissions,
  transitionStatus,
}: ContentWorkflowBarProps) {
  const router = useRouter();
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const { errorMessage, isPending, runAction } = useFormAction();
  const buttons = getWorkflowButtons(permissions);

  if (buttons.length === 0 && !permissions.canArchive && !permissions.needsApprovalNotice) {
    return null;
  }

  function triggerTransition(action: ContentWorkflowAction) {
    runAction(
      () => transitionStatus({ itemId, action }),
      () => {
        setIsArchiveOpen(false);
        showToast(copy.toasts[action]);
        router.refresh();
      },
    );
  }

  return (
    <section
      aria-labelledby="content-workflow-heading"
      className="flex flex-col gap-3 rounded-md border border-border bg-card p-4"
    >
      <h2 id="content-workflow-heading" className="text-sm font-semibold text-primary">
        {copy.heading}
      </h2>
      {permissions.needsApprovalNotice ? <Alert>{copy.needsApproval}</Alert> : null}
      <WorkflowButtonRow
        buttons={buttons}
        canArchive={permissions.canArchive}
        isPending={isPending}
        onTransition={triggerTransition}
        onRequestArchive={() => {
          setIsArchiveOpen(true);
        }}
      />
      <div aria-live="polite">
        {errorMessage !== null && !isArchiveOpen ? (
          <Alert variant="destructive">{errorMessage}</Alert>
        ) : null}
      </div>
      <ConfirmDialog
        isOpen={isArchiveOpen}
        title={copy.archiveTitle}
        description={copy.archiveDescription}
        confirmLabel={copy.archiveConfirm}
        pendingLabel={copy.working}
        cancelLabel={copy.archiveCancel}
        isPending={isPending}
        error={isArchiveOpen ? errorMessage : null}
        onCancel={() => {
          setIsArchiveOpen(false);
        }}
        onConfirm={() => {
          triggerTransition("archive");
        }}
      />
    </section>
  );
}

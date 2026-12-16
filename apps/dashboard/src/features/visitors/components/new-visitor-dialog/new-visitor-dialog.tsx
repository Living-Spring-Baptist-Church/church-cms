"use client";

import { useState } from "react";

import { Button, Dialog, type ButtonProps } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { VISITORS_COPY } from "@core/copy/visitors.copy";
import type { CreateVisitorAction } from "@core/types/visitors.types";
import { NewVisitorForm } from "@features/visitors/components/new-visitor-form/new-visitor-form";

type NewVisitorDialogProps = {
  createVisitor: CreateVisitorAction;
  /** The look of the opening button: outline among the Dashboard quick actions. */
  buttonVariant?: ButtonProps["variant"];
};

/** MEM-02: the New visitor button and the quick visitor form in a dialog. */
export function NewVisitorDialog({ createVisitor, buttonVariant }: NewVisitorDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const copy = VISITORS_COPY.newVisitor;
  return (
    <>
      <Button
        variant={buttonVariant}
        aria-haspopup="dialog"
        onClick={() => {
          setIsOpen(true);
        }}
        className="self-start"
      >
        {copy.open}
      </Button>
      <Dialog
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
        }}
        title={copy.heading}
        description={copy.description}
        closeLabel={SHELL_COPY.closeDialog}
      >
        <NewVisitorForm createVisitor={createVisitor} />
      </Dialog>
    </>
  );
}

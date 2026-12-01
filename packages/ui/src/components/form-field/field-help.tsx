import { Icon } from "#icons/icon";

type FieldIds = {
  readonly hintId: string;
  readonly errorId: string;
  /** Value for aria-describedby on the control, undefined when there is nothing to describe. */
  readonly describedBy: string | undefined;
  readonly hasError: boolean;
};

/** Ids that tie a control to its hint and error for assistive technology. */
export function describeField(fieldId: string, hint?: string, error?: string): FieldIds {
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const hasError = error !== undefined && error !== "";
  const describedBy = [hint ? hintId : null, hasError ? errorId : null].filter(Boolean).join(" ");
  return { hintId, errorId, describedBy: describedBy === "" ? undefined : describedBy, hasError };
}

type FieldHelpProps = {
  readonly ids: FieldIds;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
};

/** The hint and inline error under a form control. */
export function FieldHelp({ ids, hint, error }: FieldHelpProps) {
  return (
    <>
      {hint ? (
        <p id={ids.hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      <p id={ids.errorId} aria-live="polite" className="text-sm text-destructive-text empty:hidden">
        {ids.hasError ? (
          <span className="flex items-start gap-2">
            <Icon name="circle-alert" className="mt-0.5" />
            <span>{error}</span>
          </span>
        ) : null}
      </p>
    </>
  );
}

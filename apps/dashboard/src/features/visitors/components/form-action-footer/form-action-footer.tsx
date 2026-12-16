import { Alert, Button } from "@lbc/ui";

type FormActionFooterProps = {
  errorMessage: string | null;
  isPending: boolean;
  submitLabel: string;
  pendingLabel: string;
};

/** The end of a dialog form: the plain error, announced, then the submit button with its pending state. */
export function FormActionFooter({
  errorMessage,
  isPending,
  submitLabel,
  pendingLabel,
}: FormActionFooterProps) {
  return (
    <>
      <div aria-live="polite">
        {errorMessage === null ? null : <Alert variant="destructive">{errorMessage}</Alert>}
      </div>
      <Button type="submit" disabled={isPending} aria-busy={isPending} className="self-start">
        {isPending ? pendingLabel : submitLabel}
      </Button>
    </>
  );
}

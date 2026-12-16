import type { ReactNode } from "react";

type MemberFormSectionProps = {
  legend: string;
  children: ReactNode;
};

/** One group of the member form: a bordered fieldset, its fields in two columns from tablet width. */
export function MemberFormSection({ legend, children }: MemberFormSectionProps) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 sm:p-6">
      {/* Floated, so the legend sits inside the border like a card title instead of on the line. */}
      <legend className="float-left text-lg font-semibold text-primary">{legend}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

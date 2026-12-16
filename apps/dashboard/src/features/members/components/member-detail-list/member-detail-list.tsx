import type { ReactNode } from "react";

export type MemberDetail = {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
};

type MemberDetailListProps = {
  details: readonly MemberDetail[];
};

/** Labelled details of a member as a description list: label above the value on phones, beside it from tablet. */
export function MemberDetailList({ details }: MemberDetailListProps) {
  return (
    <dl className="flex flex-col divide-y divide-border text-sm">
      {details.map((detail) => (
        <div key={detail.id} className="grid gap-1 py-3 sm:grid-cols-3 sm:gap-4">
          <dt className="text-muted-foreground">{detail.label}</dt>
          <dd className="min-w-0 break-words sm:col-span-2">{detail.content}</dd>
        </div>
      ))}
    </dl>
  );
}

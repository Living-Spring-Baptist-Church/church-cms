import { MEMBERS_COPY } from "@core/copy/members.copy";

type MemberFieldValueProps = {
  /** Null or blank shows "Not recorded", so an empty cell is never mistaken for a missing column. */
  value: string | null;
  className?: string;
};

/** One recorded detail of a member, as stored. Phone numbers keep their stored form (no formatting helper yet). */
export function MemberFieldValue({ value, className }: MemberFieldValueProps) {
  if (value === null || value.trim() === "") {
    return <span className="text-muted-foreground">{MEMBERS_COPY.notRecorded}</span>;
  }
  return <span className={className}>{value}</span>;
}

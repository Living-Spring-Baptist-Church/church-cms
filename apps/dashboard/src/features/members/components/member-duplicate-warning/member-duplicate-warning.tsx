import Link from "next/link";

import { Alert } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import type { MemberDuplicate } from "@core/types/members.types";
import { formatCalendarDate } from "@helpers/date.utils";
import { buildMemberProfileHref } from "@helpers/members.utils";

type MemberDuplicateWarningProps = {
  duplicates: readonly MemberDuplicate[];
};

function describeDuplicate(duplicate: MemberDuplicate): string {
  const details = [
    duplicate.phone,
    duplicate.dateOfBirth === null
      ? null
      : MEMBERS_COPY.duplicates.born(formatCalendarDate(duplicate.dateOfBirth)),
    duplicate.isArchived ? MEMBERS_COPY.archived : null,
  ].filter((detail) => detail !== null);
  return details.join(MEMBERS_COPY.auxiliarySeparator);
}

/**
 * MEM-01: records that may be the same person. A warning only: the form can still be saved. Each name
 * opens in a new tab, so what was typed into the form is not lost.
 */
export function MemberDuplicateWarning({ duplicates }: MemberDuplicateWarningProps) {
  return (
    <Alert variant="warning" role="status">
      <div className="flex flex-col gap-2">
        <p className="font-semibold">{MEMBERS_COPY.duplicates.title}</p>
        <p>{MEMBERS_COPY.duplicates.description}</p>
        <ul className="flex flex-col gap-1">
          {duplicates.map((duplicate) => (
            <li key={duplicate.id}>
              <Link
                href={buildMemberProfileHref(duplicate.id)}
                target="_blank"
                className="font-medium text-link underline-offset-4 hover:underline"
              >
                {duplicate.fullName}
                <span className="sr-only"> {MEMBERS_COPY.duplicates.opensInNewTab}</span>
              </Link>{" "}
              <span className="text-muted-foreground">{describeDuplicate(duplicate)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Alert>
  );
}

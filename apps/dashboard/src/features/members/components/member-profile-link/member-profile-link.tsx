import Link from "next/link";

import { buildMemberProfileHref } from "@helpers/members.utils";

type MemberProfileLinkProps = {
  memberId: string;
  fullName: string;
};

/** The member's name as a link to their profile, in the list's table and cards. */
export function MemberProfileLink({ memberId, fullName }: MemberProfileLinkProps) {
  return (
    <Link
      href={buildMemberProfileHref(memberId)}
      className="text-link underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {fullName}
    </Link>
  );
}

import type { ReactNode } from "react";

import { MemberDetailCard } from "@features/members/components/member-detail-card/member-detail-card";
import type { ProfileSection } from "@helpers/member-profile-sections.utils";

type MemberSectionsTabProps = {
  sections: readonly ProfileSection[];
  /** More content after the cards, such as a visitor's follow-ups. */
  children?: ReactNode;
};

/** A tab made of detail cards: Contact & family and Church life. */
export function MemberSectionsTab({ sections, children }: MemberSectionsTabProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {sections.map((section) => (
          <MemberDetailCard key={section.id} section={section} />
        ))}
      </div>
      {children}
    </div>
  );
}

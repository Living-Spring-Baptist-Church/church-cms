import { Card, CardContent, CardHeader, CardTitle, ErrorState } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import type { Result } from "@core/errors/app-error";
import type {
  FollowUpAssignee,
  FollowUpPage,
  SaveFollowUpAction,
} from "@core/types/visitors.types";
import { AddFollowUpButton } from "@features/visitors/components/add-follow-up-button/add-follow-up-button";
import { FollowUpList } from "@features/visitors/components/follow-up-list/follow-up-list";
import { buildMemberProfileHref } from "@helpers/members.utils";

type VisitorFollowUpsProps = {
  memberId: string;
  visitorName: string;
  followUps: Result<FollowUpPage>;
  /** True while the record is a visitor that is not archived: only then can a follow-up be added. */
  canAdd: boolean;
  assignees: readonly FollowUpAssignee[] | null;
  saveFollowUp: SaveFollowUpAction;
};

/** MEM-02 on the profile: the person's follow-ups, kept after they become a member. */
export function VisitorFollowUps({
  memberId,
  visitorName,
  followUps,
  canAdd,
  assignees,
  saveFollowUp,
}: VisitorFollowUpsProps) {
  const copy = VISITORS_COPY.followUps;
  return (
    <Card>
      <section aria-labelledby="member-follow-ups-heading" className="flex flex-col gap-6">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle as="h2" id="member-follow-ups-heading">
            {copy.profileHeading}
          </CardTitle>
          {canAdd ? (
            <AddFollowUpButton
              memberId={memberId}
              visitorName={visitorName}
              assignees={assignees}
              saveFollowUp={saveFollowUp}
            />
          ) : null}
        </CardHeader>
        <CardContent>
          {followUps.ok ? (
            <FollowUpList
              rows={followUps.data.rows}
              showsVisitor={false}
              emptyMessage={copy.emptyProfile}
              assignees={assignees}
              saveFollowUp={saveFollowUp}
            />
          ) : (
            <ErrorState
              title={copy.errorTitle}
              titleAs="h2"
              message={followUps.error.message}
              retryLabel={copy.retry}
              retryHref={buildMemberProfileHref(memberId)}
            />
          )}
        </CardContent>
      </section>
    </Card>
  );
}

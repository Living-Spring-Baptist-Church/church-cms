import Link from "next/link";

import { Button, Card, CardContent } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import { MEMBERS_COPY } from "@core/copy/members.copy";
import type {
  MemberProfileExtras,
  MemberProfileTabActions,
} from "@core/types/member-profile.types";
import type { MemberProfile } from "@core/types/members.types";
import { MemberDetailCard } from "@features/members/components/member-detail-card/member-detail-card";
import { MemberPhoto } from "@features/members/components/member-photo/member-photo";
import { MemberPhotoRemoveButton } from "@features/members/components/member-photo-remove-button/member-photo-remove-button";
import { MemberPhotoUploadButton } from "@features/members/components/member-photo-upload-button/member-photo-upload-button";
import { MemberStatusLabel } from "@features/members/components/member-status-label/member-status-label";
import { describeOverviewRows } from "@helpers/member-profile-sections.utils";
import { buildMemberDetailsEditHref } from "@helpers/member-profile-tabs.utils";

type MemberOverviewTabProps = {
  profile: MemberProfile;
  /** Null when the extra details could not load; their rows then read "Not recorded". */
  extras: MemberProfileExtras | null;
  photoUrl: string | null;
  /** Super admin and secretary, on a record that is not archived. */
  canEdit: boolean;
  actions: Pick<MemberProfileTabActions, "uploadPhoto" | "removePhoto">;
  /** The church time zone for the consent date. */
  timeZone: string;
};

/** LBC-63 Overview: the photo, the status and the main personal details. */
export function MemberOverviewTab({
  profile,
  extras,
  photoUrl,
  canEdit,
  actions,
  timeZone,
}: MemberOverviewTabProps) {
  const copy = MEMBER_PROFILE_COPY;
  const hasPhoto = (extras?.photoPath ?? null) !== null;
  const editLink = canEdit ? (
    <Button asChild variant="outline" className="self-start">
      <Link href={buildMemberDetailsEditHref(profile.id)}>{copy.overview.editDetails}</Link>
    </Button>
  ) : null;
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 text-center">
          <MemberPhoto photoUrl={photoUrl} fullName={profile.fullName} />
          <p className="text-lg font-semibold break-words">
            {extras?.preferredName ?? profile.fullName}
          </p>
          {canEdit ? (
            <div className="flex flex-wrap justify-center gap-3">
              <MemberPhotoUploadButton
                memberId={profile.id}
                fullName={profile.fullName}
                hasPhoto={hasPhoto}
                uploadPhoto={actions.uploadPhoto}
              />
              {hasPhoto ? (
                <MemberPhotoRemoveButton
                  memberId={profile.id}
                  fullName={profile.fullName}
                  removePhoto={actions.removePhoto}
                />
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
      <div className="lg:col-span-2">
        <MemberDetailCard
          section={{
            id: "overview",
            title: copy.sections.personal,
            rows: describeOverviewRows(profile, extras, timeZone),
          }}
          leadingDetails={[
            {
              id: "status",
              label: MEMBERS_COPY.fields.status,
              content: (
                <MemberStatusLabel status={profile.status} isArchived={profile.isArchived} />
              ),
            },
          ]}
          action={editLink}
        />
      </div>
    </div>
  );
}

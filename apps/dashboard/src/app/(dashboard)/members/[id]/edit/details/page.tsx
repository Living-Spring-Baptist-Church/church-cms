import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { MEMBER_WRITE_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { saveMemberProfileDetailsAction } from "@core/services/members/member-profile.actions";
import { fetchMemberProfile } from "@core/services/members/member-profile.service";
import { fetchMemberProfileExtras } from "@core/services/members/member-profile-tabs.service";
import { MemberProfileDetailsForm } from "@features/members/components";
import { toMemberProfileDetailsDefaults } from "@helpers/member-profile-tabs.utils";
import { buildMemberProfileHref, isUuid } from "@helpers/members.utils";

export const metadata: Metadata = { title: MEMBER_PROFILE_COPY.details.pageTitle };

type EditMemberDetailsPageProps = {
  params: Promise<{ id: string }>;
};

/** LBC-63: super admin and secretary edit the extra profile details of an active member. */
export default async function EditMemberDetailsPage({ params }: EditMemberDetailsPageProps) {
  const { client } = await requireRole(MEMBER_WRITE_ROLES);
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  const [profileResult, extrasResult] = await Promise.all([
    fetchMemberProfile(client, id),
    fetchMemberProfileExtras(client, id),
  ]);
  if (!profileResult.ok) {
    throw new Error(profileResult.error.message);
  }
  if (!extrasResult.ok) {
    throw new Error(extrasResult.error.message);
  }
  const profile = profileResult.data;
  if (profile === null) {
    notFound();
  }
  const profileHref = buildMemberProfileHref(profile.id);
  if (profile.isArchived) {
    redirect(profileHref);
  }
  const copy = MEMBER_PROFILE_COPY.details;
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="edit-details-heading" className="flex max-w-4xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 id="edit-details-heading" className="text-2xl font-semibold break-words text-primary">
            {copy.heading(profile.fullName)}
          </h1>
          <p className="text-muted-foreground">{copy.description}</p>
        </header>
        <MemberProfileDetailsForm
          memberId={profile.id}
          fullName={profile.fullName}
          defaultValues={toMemberProfileDetailsDefaults(extrasResult.data)}
          profileHref={profileHref}
          saveDetails={saveMemberProfileDetailsAction}
        />
      </section>
    </main>
  );
}

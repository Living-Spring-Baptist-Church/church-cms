import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { MEMBER_WRITE_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { MEMBERS_COPY } from "@core/copy/members.copy";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import {
  fetchMemberProfile,
  loadMemberFormOptions,
} from "@core/services/members/member-profile.service";
import {
  findMemberDuplicatesAction,
  saveMemberAction,
} from "@core/services/members/members.actions";
import { MemberForm } from "@features/members/components";
import { toMemberFormDefaults } from "@helpers/member-form.utils";
import { buildMemberProfileHref, isUuid } from "@helpers/members.utils";

export const metadata: Metadata = { title: MEMBERS_COPY.form.editPageTitle };

const MEMBER_FORM_ACTIONS = {
  saveMember: saveMemberAction,
  findDuplicates: findMemberDuplicatesAction,
};

type EditMemberPageProps = {
  params: Promise<{ id: string }>;
};

/** MEM-01: super admin and secretary edit an active member. An archived record is restored first. */
export default async function EditMemberPage({ params }: EditMemberPageProps) {
  const { client } = await requireRole(MEMBER_WRITE_ROLES);
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  const [profileResult, optionsResult] = await Promise.all([
    fetchMemberProfile(client, id),
    loadMemberFormOptions(client),
  ]);
  if (!profileResult.ok) {
    throw new Error(profileResult.error.message);
  }
  if (!optionsResult.ok) {
    throw new Error(optionsResult.error.message);
  }
  const profile = profileResult.data;
  if (profile === null) {
    notFound();
  }
  if (profile.isArchived) {
    redirect(buildMemberProfileHref(profile.id));
  }
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="edit-member-heading" className="flex max-w-4xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 id="edit-member-heading" className="text-2xl font-semibold break-words text-primary">
            {MEMBERS_COPY.form.editHeading(profile.fullName)}
          </h1>
          <p className="text-muted-foreground">{MEMBERS_COPY.form.editDescription}</p>
        </header>
        <MemberForm
          memberId={profile.id}
          defaultValues={toMemberFormDefaults(profile)}
          options={optionsResult.data}
          actions={MEMBER_FORM_ACTIONS}
          cancelHref={buildMemberProfileHref(profile.id)}
        />
      </section>
    </main>
  );
}

import type { Metadata } from "next";

import { MEMBER_WRITE_ROLES } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { MEMBERS_COPY } from "@core/copy/members.copy";
import { ROUTES } from "@core/data/routes.data";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { loadMemberFormOptions } from "@core/services/members/member-profile.service";
import {
  findMemberDuplicatesAction,
  saveMemberAction,
} from "@core/services/members/members.actions";
import { MemberForm } from "@features/members/components";
import { EMPTY_MEMBER_FORM } from "@helpers/member-form.utils";

export const metadata: Metadata = { title: MEMBERS_COPY.form.newPageTitle };

const MEMBER_FORM_ACTIONS = {
  saveMember: saveMemberAction,
  findDuplicates: findMemberDuplicatesAction,
};

/** MEM-01: super admin and secretary add a member or visitor. */
export default async function NewMemberPage() {
  const { client } = await requireRole(MEMBER_WRITE_ROLES);
  const optionsResult = await loadMemberFormOptions(client);
  if (!optionsResult.ok) {
    throw new Error(optionsResult.error.message);
  }
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="new-member-heading" className="flex max-w-4xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 id="new-member-heading" className="text-2xl font-semibold text-primary">
            {MEMBERS_COPY.form.newHeading}
          </h1>
          <p className="text-muted-foreground">{MEMBERS_COPY.form.newDescription}</p>
        </header>
        <MemberForm
          memberId={null}
          defaultValues={EMPTY_MEMBER_FORM}
          options={optionsResult.data}
          actions={MEMBER_FORM_ACTIONS}
          cancelHref={ROUTES.members}
        />
      </section>
    </main>
  );
}

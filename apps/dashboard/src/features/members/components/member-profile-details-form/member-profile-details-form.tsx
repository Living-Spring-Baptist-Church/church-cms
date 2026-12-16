"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { Alert, Button, showToast } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import {
  memberProfileDetailsFormSchema,
  type MemberProfileDetailsFormInput,
  type MemberProfileDetailsFormValues,
} from "@core/schemas/member-profile.schema";
import type { SaveMemberProfileDetailsAction } from "@core/types/member-profile.types";
import { MemberProfileDetailsFields } from "@features/members/components/member-profile-details-fields/member-profile-details-fields";
import { useFormAction } from "@helpers/use-form-action";

type MemberProfileDetailsFormProps = {
  memberId: string;
  fullName: string;
  defaultValues: MemberProfileDetailsFormInput;
  /** Where Save and Cancel return to: the profile. */
  profileHref: string;
  saveDetails: SaveMemberProfileDetailsAction;
};

/** LBC-63: the extra profile details on their own page; the list is too long for a modal on a phone. */
export function MemberProfileDetailsForm({
  memberId,
  fullName,
  defaultValues,
  profileHref,
  saveDetails,
}: MemberProfileDetailsFormProps) {
  const copy = MEMBER_PROFILE_COPY.details;
  const router = useRouter();
  const { errorMessage, isPending, runAction } = useFormAction();
  const form = useForm<MemberProfileDetailsFormInput, unknown, MemberProfileDetailsFormValues>({
    resolver: zodResolver(memberProfileDetailsFormSchema),
    defaultValues,
  });

  const submit = form.handleSubmit((details) => {
    runAction(
      () => saveDetails({ memberId, details }),
      () => {
        showToast(copy.saved(fullName));
        router.push(profileHref);
      },
    );
  });

  return (
    <form
      method="post"
      onSubmit={(event) => {
        void submit(event);
      }}
      noValidate
      className="flex flex-col gap-6"
    >
      <MemberProfileDetailsFields form={form} />
      <div aria-live="polite">
        {errorMessage === null ? null : <Alert variant="destructive">{errorMessage}</Alert>}
      </div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Button asChild variant="outline">
          <Link href={profileHref}>{copy.cancel}</Link>
        </Button>
        <Button type="submit" disabled={isPending} aria-busy={isPending}>
          {isPending ? copy.submitting : copy.submit}
        </Button>
      </div>
    </form>
  );
}

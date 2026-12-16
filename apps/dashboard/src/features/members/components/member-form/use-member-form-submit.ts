"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { showToast } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import type { MemberFormValues } from "@core/schemas/members.schema";
import type { MemberDuplicate, MemberFormActions } from "@core/types/members.types";
import { toDuplicateCheck, toDuplicateCheckKey } from "@helpers/member-form.utils";
import { fullNameOf } from "@helpers/member-profile.utils";
import { buildMemberProfileHref } from "@helpers/members.utils";

type DuplicateWarning = {
  /** The name, birthday and phone the warning was given for. */
  readonly checkKey: string;
  readonly duplicates: readonly MemberDuplicate[];
};

type MemberFormSubmitOptions = {
  readonly initialMemberId: string | null;
  readonly actions: MemberFormActions;
};

/**
 * The member form's save: warn once about likely duplicates for the same name, birthday and phone, then
 * save. The warning never blocks; a failed check saves straight away. After a new member is created,
 * later saves update them, so a retry after a department error never creates the person twice.
 */
export function useMemberFormSubmit({ initialMemberId, actions }: MemberFormSubmitOptions) {
  const router = useRouter();
  const [memberId, setMemberId] = useState(initialMemberId);
  const [warning, setWarning] = useState<DuplicateWarning | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function findNewDuplicates(values: MemberFormValues): Promise<DuplicateWarning | null> {
    const checkKey = toDuplicateCheckKey(values);
    if (warning?.checkKey === checkKey) {
      return null;
    }
    const found = await actions.findDuplicates(toDuplicateCheck(values, memberId));
    return found.ok && found.data.length > 0 ? { checkKey, duplicates: found.data } : null;
  }

  async function save(values: MemberFormValues) {
    const result = await actions.saveMember({ memberId, member: values });
    // Updates after an await need their own transition, so the message shows when the button re-enables.
    startTransition(() => {
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }
      const { memberId: savedMemberId, departmentsError } = result.data;
      if (departmentsError === null) {
        showToast(MEMBERS_COPY.form.saved(fullNameOf(values)));
        router.push(buildMemberProfileHref(savedMemberId));
        return;
      }
      setMemberId(savedMemberId);
      setErrorMessage(MEMBERS_COPY.form.departmentsNotSaved(departmentsError));
    });
  }

  function submitValues(values: MemberFormValues) {
    setErrorMessage(null);
    startTransition(async () => {
      const newWarning = await findNewDuplicates(values);
      if (newWarning !== null) {
        startTransition(() => {
          setWarning(newWarning);
        });
        return;
      }
      await save(values);
    });
  }

  return {
    submitValues,
    isPending,
    errorMessage,
    duplicates: warning?.duplicates ?? null,
  };
}

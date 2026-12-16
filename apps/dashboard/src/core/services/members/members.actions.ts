"use server";

import { logger } from "@config/logger";
import { MEMBER_WRITE_ROLES, SUPER_ADMIN_ROLES } from "@core/auth/roles";
import type { ActionResult } from "@core/errors/app-error";
import {
  archiveMemberSchema,
  memberDuplicateCheckSchema,
  restoreMemberSchema,
  saveMemberSchema,
  type ArchiveMemberInput,
  type MemberDuplicateCheckInput,
  type RestoreMemberInput,
  type SaveMemberInput,
} from "@core/schemas/members.schema";
import { findMemberDuplicates } from "@core/services/members/member-profile.service";
import {
  archiveMember,
  createMember,
  restoreMember,
  setMemberDepartments,
  updateMember,
} from "@core/services/members/member-write.service";
import { runMemberAction } from "@core/services/members/run-member-action";
import type { MemberDuplicate, MemberSaveOutcome } from "@core/types/members.types";

/**
 * MEM-01: creates or updates the member, then sets their departments. The details stay saved when the
 * departments fail (for example a secretary removing a child from a children's ministry), and the
 * outcome says so, so the form can keep the new id and show why.
 */
export async function saveMemberAction(
  input: SaveMemberInput,
): Promise<ActionResult<MemberSaveOutcome>> {
  return runMemberAction({
    operation: "Save member",
    schema: saveMemberSchema,
    input,
    allowedRoles: MEMBER_WRITE_ROLES,
    isWrite: true,
    run: async ({ client }, { memberId, member }) => {
      const saved =
        memberId === null
          ? await createMember(client, member)
          : await updateMember(client, memberId, member);
      if (!saved.ok) {
        return saved;
      }
      const departments = await setMemberDepartments(client, saved.data, member.departmentIds);
      if (!departments.ok) {
        logger.warn("Set member departments failed", {
          code: departments.error.code,
          detail: departments.error.technicalDetail,
        });
      }
      return {
        ok: true,
        data: {
          memberId: saved.data,
          departmentsError: departments.ok ? null : departments.error.message,
        },
      };
    },
  });
}

/** MEM-01: likely duplicates to warn about before saving. Never blocks a save. */
export async function findMemberDuplicatesAction(
  input: MemberDuplicateCheckInput,
): Promise<ActionResult<readonly MemberDuplicate[]>> {
  return runMemberAction({
    operation: "Find member duplicates",
    schema: memberDuplicateCheckSchema,
    input,
    allowedRoles: MEMBER_WRITE_ROLES,
    isWrite: false,
    run: ({ client }, check) => findMemberDuplicates(client, check),
  });
}

/** MEM-05: archives with a reason; the record and its history stay. */
export async function archiveMemberAction(input: ArchiveMemberInput): Promise<ActionResult> {
  return runMemberAction({
    operation: "Archive member",
    schema: archiveMemberSchema,
    input,
    allowedRoles: MEMBER_WRITE_ROLES,
    isWrite: true,
    run: ({ client }, { memberId, reason }) => archiveMember(client, memberId, reason),
  });
}

/** MEM-05: super admin only. */
export async function restoreMemberAction(input: RestoreMemberInput): Promise<ActionResult> {
  return runMemberAction({
    operation: "Restore member",
    schema: restoreMemberSchema,
    input,
    allowedRoles: SUPER_ADMIN_ROLES,
    isWrite: true,
    run: ({ client }, { memberId }) => restoreMember(client, memberId),
  });
}

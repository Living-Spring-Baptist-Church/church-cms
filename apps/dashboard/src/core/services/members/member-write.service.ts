import {
  ArchiveMemberDocument,
  CreateMemberDocument,
  RestoreMemberDocument,
  SetMemberDepartmentsDocument,
  UpdateMemberDocument,
} from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { runMutation } from "@config/graphql-client";
import { createAppError, type Result } from "@core/errors/app-error";
import type { MemberFormValues } from "@core/schemas/members.schema";
import { toMemberWriteVariables } from "@helpers/member-form.utils";

type SavedRecord = { readonly id: string } | null;

// Each function returns the row it saved; null would break the API contract.
export function toSavedId(operation: string, record: SavedRecord): Result<string> {
  if (record === null) {
    return { ok: false, error: createAppError("server", `${operation} returned null`) };
  }
  return { ok: true, data: record.id };
}

function toEmptyResult(result: Result<string>): Result<undefined> {
  return result.ok ? { ok: true, data: undefined } : result;
}

/** MEM-01: creates the member and returns their id. Consent is required by the database. */
export async function createMember(
  client: Client,
  values: MemberFormValues,
): Promise<Result<string>> {
  const result = await runMutation({
    client,
    document: CreateMemberDocument,
    variables: toMemberWriteVariables(values),
  });
  return result.ok ? toSavedId("createMember", result.data.createMember) : result;
}

/** MEM-01: saves every field of an active member. updateMember clears anything left out, so all are sent. */
export async function updateMember(
  client: Client,
  memberId: string,
  values: MemberFormValues,
): Promise<Result<string>> {
  const result = await runMutation({
    client,
    document: UpdateMemberDocument,
    variables: { memberId, ...toMemberWriteVariables(values) },
  });
  return result.ok ? toSavedId("updateMember", result.data.updateMember) : result;
}

/** MEM-03: the member belongs to exactly these departments afterwards. */
export async function setMemberDepartments(
  client: Client,
  memberId: string,
  departmentIds: readonly string[],
): Promise<Result<undefined>> {
  const result = await runMutation({
    client,
    document: SetMemberDepartmentsDocument,
    variables: { memberId, departmentIds: [...departmentIds] },
  });
  return toEmptyResult(
    result.ok ? toSavedId("setMemberDepartments", result.data.setMemberDepartments) : result,
  );
}

/** MEM-05: archives with a reason, which the audit log keeps. */
export async function archiveMember(
  client: Client,
  memberId: string,
  reason: string,
): Promise<Result<undefined>> {
  const result = await runMutation({
    client,
    document: ArchiveMemberDocument,
    variables: { memberId, reason },
  });
  return toEmptyResult(result.ok ? toSavedId("archiveMember", result.data.archiveMember) : result);
}

/** MEM-05: super admin only; the database refuses everyone else. */
export async function restoreMember(client: Client, memberId: string): Promise<Result<undefined>> {
  const result = await runMutation({
    client,
    document: RestoreMemberDocument,
    variables: { memberId },
  });
  return toEmptyResult(result.ok ? toSavedId("restoreMember", result.data.restoreMember) : result);
}

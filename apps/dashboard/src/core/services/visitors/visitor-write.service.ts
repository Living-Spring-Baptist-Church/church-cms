import {
  ConvertVisitorToMemberDocument,
  CreateVisitorDocument,
  CreateVisitorFollowupDocument,
  UpdateVisitorFollowupDocument,
} from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { runMutation } from "@config/graphql-client";
import type { Result } from "@core/errors/app-error";
import type { CreateVisitorValues, SaveFollowUpValues } from "@core/schemas/visitors.schema";
import { toSavedId } from "@core/services/members/member-write.service";

/** MEM-02: registers an adult visitor and returns their member id. */
export async function createVisitor(
  client: Client,
  values: CreateVisitorValues,
): Promise<Result<string>> {
  const result = await runMutation({ client, document: CreateVisitorDocument, variables: values });
  return result.ok ? toSavedId("createVisitor", result.data.createVisitor) : result;
}

/** MEM-02: the same record becomes an active member. A null join date is today in church time. */
export async function convertVisitor(
  client: Client,
  memberId: string,
  joinedOn: string | null,
): Promise<Result<string>> {
  const result = await runMutation({
    client,
    document: ConvertVisitorToMemberDocument,
    variables: { memberId, joinedOn },
  });
  return result.ok
    ? toSavedId("convertVisitorToMember", result.data.convertVisitorToMember)
    : result;
}

/** MEM-02: adds a follow-up (pending), or replaces every field of an existing one. */
export async function saveFollowUp(
  client: Client,
  values: SaveFollowUpValues,
): Promise<Result<string>> {
  const { followupId, memberId, status, assignedTo, dueOn, notes } = values;
  if (followupId === null) {
    const created = await runMutation({
      client,
      document: CreateVisitorFollowupDocument,
      variables: { memberId, assignedTo, dueOn, notes },
    });
    return created.ok
      ? toSavedId("createVisitorFollowup", created.data.createVisitorFollowup)
      : created;
  }
  const updated = await runMutation({
    client,
    document: UpdateVisitorFollowupDocument,
    variables: { followupId, status, assignedTo, dueOn, notes },
  });
  return updated.ok
    ? toSavedId("updateVisitorFollowup", updated.data.updateVisitorFollowup)
    : updated;
}

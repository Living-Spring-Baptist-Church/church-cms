"use server";

import { MEMBER_WRITE_ROLES, VISITOR_CARE_ROLES } from "@core/auth/roles";
import { ROUTES } from "@core/data/routes.data";
import type { ActionResult } from "@core/errors/app-error";
import {
  convertVisitorSchema,
  createVisitorSchema,
  saveFollowUpSchema,
  type ConvertVisitorInput,
  type CreateVisitorInput,
  type SaveFollowUpInput,
} from "@core/schemas/visitors.schema";
import { runMemberAction } from "@core/services/members/run-member-action";
import {
  convertVisitor,
  createVisitor,
  saveFollowUp,
} from "@core/services/visitors/visitor-write.service";

/** MEM-02: registers an adult visitor (super admin or secretary) and returns their member id. */
export async function createVisitorAction(
  input: CreateVisitorInput,
): Promise<ActionResult<string>> {
  return runMemberAction({
    operation: "Register visitor",
    schema: createVisitorSchema,
    input,
    allowedRoles: MEMBER_WRITE_ROLES,
    isWrite: true,
    revalidateRoute: ROUTES.home,
    run: ({ client }, visitor) => createVisitor(client, visitor),
  });
}

/** MEM-02: super admin, pastor or secretary turn a visitor into an active member. */
export async function convertVisitorAction(input: ConvertVisitorInput): Promise<ActionResult> {
  return runMemberAction({
    operation: "Convert visitor",
    schema: convertVisitorSchema,
    input,
    allowedRoles: VISITOR_CARE_ROLES,
    isWrite: true,
    revalidateRoute: ROUTES.home,
    run: async ({ client }, { memberId, joinedOn }) => {
      const converted = await convertVisitor(client, memberId, joinedOn);
      return converted.ok ? { ok: true, data: undefined } : converted;
    },
  });
}

/** MEM-02: adds or saves a follow-up (super admin, pastor or secretary). */
export async function saveFollowUpAction(input: SaveFollowUpInput): Promise<ActionResult> {
  return runMemberAction({
    operation: "Save follow-up",
    schema: saveFollowUpSchema,
    input,
    allowedRoles: VISITOR_CARE_ROLES,
    isWrite: true,
    revalidateRoute: ROUTES.home,
    run: async ({ client }, followUp) => {
      const saved = await saveFollowUp(client, followUp);
      return saved.ok ? { ok: true, data: undefined } : saved;
    },
  });
}

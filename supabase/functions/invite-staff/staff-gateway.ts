import { z } from "zod";

import type { Logger } from "../_shared/logger.ts";
import { isDatabaseErrorCode } from "./invite-staff.errors.ts";
import type { InviteOutcome, InvitedStaff, StaffInvite } from "./invite-staff.types.ts";

// Calls the GraphQL API as the signed-in caller (their access token, never the service role key), so the
// database checks the super admin role at aal2 and the audit log records the caller as the actor.

const GRAPHQL_PATH = "/graphql/v1";
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

const CHECK_STAFF_INVITE = `query CheckStaffInvite($email: String!, $fullName: String!, $roles: [String]!, $departmentId: UUID) {
  checkStaffInvite(pEmail: $email, pFullName: $fullName, pRoles: $roles, pDepartmentId: $departmentId)
}`;

const ADD_INVITED_STAFF = `mutation AddInvitedStaff($staffId: UUID!, $fullName: String!, $roles: [String]!, $departmentId: UUID) {
  addInvitedStaff(pStaffId: $staffId, pFullName: $fullName, pRoles: $roles, pDepartmentId: $departmentId) {
    id
    fullName
    isActive
  }
}`;

const GRAPHQL_BODY_SCHEMA = z.object({
  data: z.unknown().optional(),
  errors: z.array(z.object({ message: z.string() })).optional(),
});
const CHECK_DATA_SCHEMA = z.object({ checkStaffInvite: z.literal(true) });
const ADD_DATA_SCHEMA = z.object({
  addInvitedStaff: z.object({ id: z.string(), fullName: z.string(), isActive: z.boolean() }),
});

export type StaffGateway = {
  checkStaffInvite(invite: StaffInvite): Promise<InviteOutcome<undefined>>;
  addInvitedStaff(staffId: string, invite: StaffInvite): Promise<InviteOutcome<InvitedStaff>>;
};

export type StaffGatewayOptions = {
  readonly supabaseUrl: string;
  readonly anonKey: string;
  readonly accessToken: string;
  readonly logger: Logger;
  readonly fetchImplementation?: typeof fetch;
};

type GraphqlRequest = {
  readonly query: string;
  readonly variables: Readonly<Record<string, unknown>>;
};

function interpretBody(body: unknown, logger: Logger): InviteOutcome<unknown> {
  const parsed = GRAPHQL_BODY_SCHEMA.safeParse(body);
  if (!parsed.success) {
    logger.error("graphql_unexpected_body");
    return { ok: false, code: "INTERNAL_ERROR" };
  }
  const firstError = parsed.data.errors?.[0];
  if (firstError === undefined) {
    return { ok: true, data: parsed.data.data };
  }
  if (isDatabaseErrorCode(firstError.message)) {
    return { ok: false, code: firstError.message };
  }
  // Only the code: an unexpected message can echo input such as an email address.
  logger.error("graphql_error", { code: "INTERNAL_ERROR" });
  return { ok: false, code: "INTERNAL_ERROR" };
}

export function createStaffGateway(options: StaffGatewayOptions): StaffGateway {
  const { supabaseUrl, anonKey, accessToken, logger, fetchImplementation = fetch } = options;

  const send = async (request: GraphqlRequest): Promise<InviteOutcome<unknown>> => {
    try {
      const response = await fetchImplementation(`${supabaseUrl}${GRAPHQL_PATH}`, {
        method: "POST",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
      });
      if (response.status === HTTP_UNAUTHORIZED || response.status === HTTP_FORBIDDEN) {
        return { ok: false, code: "AUTH_FORBIDDEN" };
      }
      if (!response.ok) {
        logger.error("graphql_http_error", { status: response.status });
        return { ok: false, code: "INTERNAL_ERROR" };
      }
      return interpretBody(await response.json(), logger);
    } catch (error) {
      logger.error("graphql_unreachable", {
        name: error instanceof Error ? error.name : "unknown",
      });
      return { ok: false, code: "INTERNAL_ERROR" };
    }
  };

  const parseData = <TData>(
    outcome: InviteOutcome<unknown>,
    schema: z.ZodType<TData>,
  ): InviteOutcome<TData> => {
    if (!outcome.ok) {
      return outcome;
    }
    const parsed = schema.safeParse(outcome.data);
    if (!parsed.success) {
      logger.error("graphql_unexpected_data");
      return { ok: false, code: "INTERNAL_ERROR" };
    }
    return { ok: true, data: parsed.data };
  };

  return {
    async checkStaffInvite(invite) {
      const outcome = await send({ query: CHECK_STAFF_INVITE, variables: { ...invite } });
      const checked = parseData(outcome, CHECK_DATA_SCHEMA);
      return checked.ok ? { ok: true, data: undefined } : checked;
    },
    async addInvitedStaff(staffId, invite) {
      const { fullName, roles, departmentId } = invite;
      const outcome = await send({
        query: ADD_INVITED_STAFF,
        variables: { staffId, fullName, roles, departmentId },
      });
      const added = parseData(outcome, ADD_DATA_SCHEMA);
      return added.ok ? { ok: true, data: added.data.addInvitedStaff } : added;
    },
  };
}

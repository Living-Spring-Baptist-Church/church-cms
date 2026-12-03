import { z } from "zod";

import type { AuthAdminPort } from "../../../packages/providers/src/auth-admin/auth-admin.port.ts";
import type { Logger } from "../_shared/logger.ts";
import {
  HTTP_STATUS,
  HTTP_STATUS_BY_ERROR_CODE,
  type InviteStaffErrorCode,
} from "./invite-staff.errors.ts";
import { inviteStaff } from "./invite-staff.service.ts";
import type { StaffGateway } from "./staff-gateway.ts";

const ALLOWED_METHOD = "POST";
const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;
const REQUEST_ID_HEADER = "x-request-id";

// Shape only. The database validates names, roles, departments and existing accounts.
const INVITE_REQUEST_SCHEMA = z.object({
  email: z.email(),
  fullName: z.string(),
  roles: z.array(z.string()).min(1),
  departmentId: z.guid().nullish(),
});

export type InviteStaffHandlerDependencies = {
  readonly authAdmin: AuthAdminPort;
  readonly createGateway: (accessToken: string, logger: Logger) => StaffGateway;
  readonly createLogger: (requestId: string) => Logger;
  readonly createRequestId?: () => string;
};

function respond(status: number, body: unknown, requestId: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", [REQUEST_ID_HEADER]: requestId },
  });
}

function respondWithError(code: InviteStaffErrorCode, requestId: string, status?: number) {
  return respond(status ?? HTTP_STATUS_BY_ERROR_CODE[code], { error: { code } }, requestId);
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** POST /functions/v1/invite-staff. Thin: parse, call the service, respond. */
export function createInviteStaffHandler(dependencies: InviteStaffHandlerDependencies) {
  const { authAdmin, createGateway, createLogger } = dependencies;
  const createRequestId = dependencies.createRequestId ?? (() => crypto.randomUUID());

  return async (request: Request): Promise<Response> => {
    const requestId = request.headers.get(REQUEST_ID_HEADER) ?? createRequestId();
    const logger = createLogger(requestId);

    if (request.method !== ALLOWED_METHOD) {
      return respondWithError("VALIDATION_FAILED", requestId, HTTP_STATUS.methodNotAllowed);
    }
    const accessToken = BEARER_PATTERN.exec(request.headers.get("Authorization") ?? "")?.[1];
    if (accessToken === undefined) {
      return respondWithError("AUTH_FORBIDDEN", requestId);
    }
    const parsed = INVITE_REQUEST_SCHEMA.safeParse(await readJson(request));
    if (!parsed.success) {
      logger.info("invite_request_invalid");
      return respondWithError("VALIDATION_FAILED", requestId);
    }

    const invite = { ...parsed.data, departmentId: parsed.data.departmentId ?? null };
    const gateway = createGateway(accessToken, logger);
    const outcome = await inviteStaff(invite, { gateway, authAdmin, logger });
    if (!outcome.ok) {
      return respondWithError(outcome.code, requestId);
    }
    return respond(HTTP_STATUS.created, { staff: outcome.data }, requestId);
  };
}

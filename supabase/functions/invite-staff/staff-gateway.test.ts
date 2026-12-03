import { describe, expect, it, vi } from "vitest";

import { createStaffGateway } from "./staff-gateway.ts";
import { createFakes, INVITED_STAFF, NEW_USER_ID, VALID_INVITE } from "./test/fakes.ts";

const SUPABASE_URL = "http://127.0.0.1:54321";
const ANON_KEY = "anon-key";
const ACCESS_TOKEN = "caller-access-token";

function createGateway(response: Response | Error) {
  const fetchImplementation = vi.fn<typeof fetch>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );
  const { logger } = createFakes();
  const gateway = createStaffGateway({
    supabaseUrl: SUPABASE_URL,
    anonKey: ANON_KEY,
    accessToken: ACCESS_TOKEN,
    logger,
    fetchImplementation,
  });
  return { gateway, fetchImplementation, logger };
}

function readSentBody(init: RequestInit | undefined): { query: string; variables: unknown } {
  if (typeof init?.body !== "string") {
    throw new Error("expected a JSON string body");
  }
  return JSON.parse(init.body) as { query: string; variables: unknown };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("createStaffGateway", () => {
  it("should run checkStaffInvite as the caller through the GraphQL endpoint", async () => {
    const { gateway, fetchImplementation } = createGateway(
      jsonResponse({ data: { checkStaffInvite: true } }),
    );

    await expect(gateway.checkStaffInvite(VALID_INVITE)).resolves.toEqual({
      ok: true,
      data: undefined,
    });
    const [url, init] = fetchImplementation.mock.calls[0] ?? [];
    expect(url).toBe(`${SUPABASE_URL}/graphql/v1`);
    expect(init?.headers).toMatchObject({
      apikey: ANON_KEY,
      Authorization: `Bearer ${ACCESS_TOKEN}`,
    });
    const sentBody = readSentBody(init);
    expect(sentBody.query).toContain("checkStaffInvite(");
    expect(sentBody.variables).toEqual(VALID_INVITE);
  });

  it("should return the created staff row from addInvitedStaff without sending the email", async () => {
    const { gateway, fetchImplementation } = createGateway(
      jsonResponse({ data: { addInvitedStaff: INVITED_STAFF } }),
    );

    await expect(gateway.addInvitedStaff(NEW_USER_ID, VALID_INVITE)).resolves.toEqual({
      ok: true,
      data: INVITED_STAFF,
    });
    const sentBody = readSentBody(fetchImplementation.mock.calls[0]?.[1]);
    expect(sentBody.variables).toEqual({
      staffId: NEW_USER_ID,
      fullName: VALID_INVITE.fullName,
      roles: VALID_INVITE.roles,
      departmentId: VALID_INVITE.departmentId,
    });
  });

  it.each(["AUTH_FORBIDDEN", "VALIDATION_FAILED", "NOT_FOUND", "STAFF_ALREADY_EXISTS"])(
    "should pass the database code %s through",
    async (code) => {
      const { gateway } = createGateway(jsonResponse({ data: null, errors: [{ message: code }] }));

      await expect(gateway.checkStaffInvite(VALID_INVITE)).resolves.toEqual({ ok: false, code });
    },
  );

  it("should turn an unknown GraphQL error into INTERNAL_ERROR and log only the code", async () => {
    const { gateway, logger } = createGateway(
      jsonResponse({ errors: [{ message: "Unknown field for leak@example.org" }] }),
    );

    await expect(gateway.addInvitedStaff(NEW_USER_ID, VALID_INVITE)).resolves.toEqual({
      ok: false,
      code: "INTERNAL_ERROR",
    });
    expect(logger.error).toHaveBeenCalledWith("graphql_error", { code: "INTERNAL_ERROR" });
    expect(JSON.stringify(vi.mocked(logger.error).mock.calls)).not.toContain("leak@example.org");
  });

  it.each([401, 403])("should answer HTTP %i from the API with AUTH_FORBIDDEN", async (status) => {
    const { gateway } = createGateway(jsonResponse({}, status));

    await expect(gateway.checkStaffInvite(VALID_INVITE)).resolves.toEqual({
      ok: false,
      code: "AUTH_FORBIDDEN",
    });
  });

  it.each([
    ["a server error", jsonResponse({}, 500)],
    ["a body that is not a GraphQL response", jsonResponse("unexpected")],
    ["data of the wrong shape", jsonResponse({ data: { checkStaffInvite: false } })],
    ["an unreachable API", new TypeError("fetch failed")],
  ])("should answer %s with INTERNAL_ERROR", async (_description, response) => {
    const { gateway } = createGateway(response);

    await expect(gateway.checkStaffInvite(VALID_INVITE)).resolves.toEqual({
      ok: false,
      code: "INTERNAL_ERROR",
    });
  });
});

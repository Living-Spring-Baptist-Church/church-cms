import { describe, expect, it, vi } from "vitest";

import { createInviteStaffHandler } from "./invite-staff.handler.ts";
import { createFakes, DEPARTMENT_ID, INVITED_STAFF, VALID_INVITE } from "./test/fakes.ts";

const ACCESS_TOKEN = "caller-access-token";
const REQUEST_ID = "request-1";
const ENDPOINT = "http://127.0.0.1:54321/functions/v1/invite-staff";

function createHandler(fakes = createFakes()) {
  const createGateway = vi.fn(() => fakes.gateway);
  const handler = createInviteStaffHandler({
    authAdmin: fakes.authAdmin,
    createGateway,
    createLogger: () => fakes.logger,
    createRequestId: () => REQUEST_ID,
  });
  return { handler, createGateway, fakes };
}

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${ACCESS_TOKEN}`, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("invite-staff handler", () => {
  it("should invite with the caller's token and answer 201 with the staff row", async () => {
    const { handler, createGateway, fakes } = createHandler();

    const response = await handler(post(VALID_INVITE));

    expect(response.status).toBe(201);
    expect(response.headers.get("x-request-id")).toBe(REQUEST_ID);
    await expect(response.json()).resolves.toEqual({ staff: INVITED_STAFF });
    expect(createGateway).toHaveBeenCalledWith(ACCESS_TOKEN, fakes.logger);
  });

  it("should treat a missing department as none and keep a given request id", async () => {
    const { handler, fakes } = createHandler();
    const withoutDepartment = {
      email: VALID_INVITE.email,
      fullName: VALID_INVITE.fullName,
      roles: VALID_INVITE.roles,
    };

    const response = await handler(post(withoutDepartment, { "x-request-id": "from-caller" }));

    expect(response.headers.get("x-request-id")).toBe("from-caller");
    expect(fakes.gateway.checkStaffInvite).toHaveBeenCalledWith({
      ...withoutDepartment,
      departmentId: null,
    });
  });

  it("should refuse any method other than POST with 405", async () => {
    const { handler } = createHandler();

    const response = await handler(new Request(ENDPOINT, { method: "GET" }));

    expect(response.status).toBe(405);
    await expect(response.json()).resolves.toEqual({ error: { code: "VALIDATION_FAILED" } });
  });

  it("should refuse a request without a bearer token with 403", async () => {
    const { handler, fakes } = createHandler();

    const response = await handler(
      new Request(ENDPOINT, { method: "POST", body: JSON.stringify(VALID_INVITE) }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: { code: "AUTH_FORBIDDEN" } });
    expect(fakes.authAdmin.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it.each([
    ["a body that is not JSON", "{not json"],
    ["an invalid email", { ...VALID_INVITE, email: "not-an-email" }],
    ["no roles", { ...VALID_INVITE, roles: [] }],
    ["a department id that is not a uuid", { ...VALID_INVITE, departmentId: "choir" }],
    [
      "a missing name",
      { email: VALID_INVITE.email, roles: ["usher"], departmentId: DEPARTMENT_ID },
    ],
  ])("should refuse %s with 400 before calling anything", async (_description, body) => {
    const { handler, fakes } = createHandler();

    const response = await handler(post(body));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(fakes.gateway.checkStaffInvite).not.toHaveBeenCalled();
  });

  it.each([
    ["AUTH_FORBIDDEN", 403],
    ["NOT_FOUND", 404],
    ["STAFF_ALREADY_EXISTS", 409],
  ] as const)("should answer %s from the database with %i", async (code, status) => {
    const { handler } = createHandler(createFakes({ check: { ok: false, code } }));

    const response = await handler(post(VALID_INVITE));

    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toEqual({ error: { code } });
  });

  it.each([
    ["rate_limited", "STAFF_INVITE_RATE_LIMITED", 429],
    ["unavailable", "STAFF_INVITE_UNAVAILABLE", 502],
  ] as const)("should answer the auth failure %s as %s with %i", async (failure, code, status) => {
    const { handler } = createHandler(createFakes({ invite: { ok: false, code: failure } }));

    const response = await handler(post(VALID_INVITE));

    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toEqual({ error: { code } });
  });
});

import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createEdgeFunctionClient } from "./edge-function-client";

const RESPONSE_SCHEMA = z.object({ staff: z.object({ id: z.string() }) });

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createClient(fetchImplementation: typeof fetch) {
  return createEdgeFunctionClient({
    supabaseUrl: "http://127.0.0.1:54321",
    anonKey: "anon",
    accessToken: "token",
    fetchImplementation,
  });
}

function invokeWith(fetchImplementation: typeof fetch) {
  return createClient(fetchImplementation).invoke({
    functionName: "invite-staff",
    body: { email: "new@demo.church" },
    responseSchema: RESPONSE_SCHEMA,
  });
}

describe("createEdgeFunctionClient", () => {
  it("should post JSON with the anon key and the user's token and return parsed data", async () => {
    const fetchImplementation = vi.fn<typeof fetch>(() =>
      Promise.resolve(jsonResponse({ staff: { id: "s1" } }, 201)),
    );

    await expect(invokeWith(fetchImplementation)).resolves.toEqual({
      ok: true,
      data: { staff: { id: "s1" } },
    });
    const [url, init] = fetchImplementation.mock.calls[0] ?? [];
    expect(url).toBe("http://127.0.0.1:54321/functions/v1/invite-staff");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({
      apikey: "anon",
      Authorization: "Bearer token",
      "Content-Type": "application/json",
    });
    expect(init?.body).toBe(JSON.stringify({ email: "new@demo.church" }));
  });

  it.each([
    [409, "STAFF_ALREADY_EXISTS", "staff_already_exists"],
    [429, "STAFF_INVITE_RATE_LIMITED", "staff_invite_rate_limited"],
    [502, "STAFF_INVITE_UNAVAILABLE", "staff_invite_unavailable"],
    [403, "AUTH_FORBIDDEN", "forbidden"],
    [500, "INTERNAL_ERROR", "server"],
  ])("should classify HTTP %i with code %s as %s", async (status, code, expected) => {
    const result = await invokeWith(() =>
      Promise.resolve(jsonResponse({ error: { code } }, status)),
    );

    expect(result.ok ? null : result.error.code).toBe(expected);
    expect(result.ok ? null : result.error.technicalDetail).toContain(code);
  });

  it("should classify a failure without a code by its HTTP status", async () => {
    const result = await invokeWith(() =>
      Promise.resolve(new Response("gateway", { status: 401 })),
    );

    expect(result.ok ? null : result.error.code).toBe("unauthenticated");
  });

  it("should report a network failure when the request cannot be sent", async () => {
    const result = await invokeWith(() => Promise.reject(new TypeError("fetch failed")));

    expect(result.ok ? null : result.error.code).toBe("network");
  });

  it("should report a server fault when a success body has the wrong shape", async () => {
    const result = await invokeWith(() => Promise.resolve(jsonResponse({ unexpected: true }, 201)));

    expect(result.ok ? null : result.error.code).toBe("server");
  });
});

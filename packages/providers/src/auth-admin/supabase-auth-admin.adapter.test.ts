import { describe, expect, it, vi } from "vitest";

import { createSupabaseAuthAdmin } from "./create-supabase-auth-admin.ts";
import { createSupabaseAuthAdminPort, mapAuthAdminError } from "./supabase-auth-admin.adapter.ts";

const USER_ID = "user-1";
const EMAIL = "new.staff@example.org";

function createFakeAdmin(inviteResult: unknown, deleteResult: unknown = { data: {}, error: null }) {
  const admin = {
    inviteUserByEmail: vi.fn().mockResolvedValue(inviteResult),
    deleteUser: vi.fn().mockResolvedValue(deleteResult),
  };
  return { admin, port: createSupabaseAuthAdminPort(admin) };
}

describe("createSupabaseAuthAdminPort", () => {
  it("should return the new user id when the invite is sent", async () => {
    const { admin, port } = createFakeAdmin({ data: { user: { id: USER_ID } }, error: null });

    await expect(port.inviteUserByEmail(EMAIL)).resolves.toEqual({
      ok: true,
      data: { userId: USER_ID },
    });
    expect(admin.inviteUserByEmail).toHaveBeenCalledWith(EMAIL);
  });

  it("should report email_exists when the email already has an account", async () => {
    const { port } = createFakeAdmin({
      data: { user: null },
      error: { name: "AuthApiError", message: "exists", status: 422, code: "email_exists" },
    });

    await expect(port.inviteUserByEmail(EMAIL)).resolves.toEqual({
      ok: false,
      code: "email_exists",
    });
  });

  it("should delete the user and report success", async () => {
    const { admin, port } = createFakeAdmin({ data: { user: null }, error: null });

    await expect(port.deleteUser(USER_ID)).resolves.toEqual({ ok: true, data: undefined });
    expect(admin.deleteUser).toHaveBeenCalledWith(USER_ID);
  });

  it("should report a failed delete as unavailable", async () => {
    const { port } = createFakeAdmin(
      { data: { user: null }, error: null },
      { data: null, error: { name: "AuthApiError", message: "down", status: 500 } },
    );

    await expect(port.deleteUser(USER_ID)).resolves.toEqual({ ok: false, code: "unavailable" });
  });
});

describe("mapAuthAdminError", () => {
  it.each([
    [{ code: "email_exists" }, "email_exists"],
    [{ code: "user_already_exists" }, "email_exists"],
    [{ status: 429 }, "rate_limited"],
    [{ code: "over_email_send_rate_limit" }, "rate_limited"],
    [{ status: 500 }, "unavailable"],
    [{}, "unavailable"],
  ])("should map %o to %s", (error, expected) => {
    expect(mapAuthAdminError(error)).toBe(expected);
  });
});

describe("createSupabaseAuthAdmin", () => {
  it("should build a port without contacting the provider", () => {
    const port = createSupabaseAuthAdmin({
      supabaseUrl: "http://127.0.0.1:54321",
      serviceRoleKey: "test-key",
    });

    expect(typeof port.inviteUserByEmail).toBe("function");
    expect(typeof port.deleteUser).toBe("function");
  });
});

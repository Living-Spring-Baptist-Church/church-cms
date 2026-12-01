import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  AuthAdminFailureCode,
  AuthAdminPort,
  AuthAdminResult,
  InvitedUser,
} from "./auth-admin.port.ts";

type VendorAdmin = SupabaseClient["auth"]["admin"];

/** The part of the vendor admin client the adapter uses, so tests can supply a small fake. */
export type SupabaseAuthAdminApi = Pick<VendorAdmin, "inviteUserByEmail" | "deleteUser">;

type VendorAdminError = {
  readonly status?: number | undefined;
  readonly code?: string | undefined;
};

const EMAIL_EXISTS_CODES: readonly string[] = ["email_exists", "user_already_exists"];
const HTTP_TOO_MANY_REQUESTS = 429;
const RATE_LIMIT_CODE_PATTERN = /rate_limit/;

export function mapAuthAdminError(error: VendorAdminError): AuthAdminFailureCode {
  const vendorCode = error.code ?? "";
  if (EMAIL_EXISTS_CODES.includes(vendorCode)) {
    return "email_exists";
  }
  if (error.status === HTTP_TOO_MANY_REQUESTS || RATE_LIMIT_CODE_PATTERN.test(vendorCode)) {
    return "rate_limited";
  }
  return "unavailable";
}

function fail(error: VendorAdminError): { ok: false; code: AuthAdminFailureCode } {
  return { ok: false, code: mapAuthAdminError(error) };
}

export function createSupabaseAuthAdminPort(admin: SupabaseAuthAdminApi): AuthAdminPort {
  return {
    async inviteUserByEmail(email: string): Promise<AuthAdminResult<InvitedUser>> {
      const { data, error } = await admin.inviteUserByEmail(email);
      if (error !== null) {
        return fail(error);
      }
      return { ok: true, data: { userId: data.user.id } };
    },
    async deleteUser(userId: string): Promise<AuthAdminResult<undefined>> {
      const { error } = await admin.deleteUser(userId);
      if (error !== null) {
        return fail(error);
      }
      return { ok: true, data: undefined };
    },
  };
}

// The auth administration port (ADR-016). It needs the service role key, so only edge functions use it
// (CLAUDE.md rule 8); it is deliberately not exported from the package entry the apps import.
// Files in this folder import with explicit .ts extensions because the edge runtime (Deno) requires them.

/** Why an administration call failed. Never carries vendor text, which can contain an email address. */
export type AuthAdminFailureCode = "email_exists" | "rate_limited" | "unavailable";

export type AuthAdminResult<TData> =
  | { readonly ok: true; readonly data: TData }
  | { readonly ok: false; readonly code: AuthAdminFailureCode };

export type InvitedUser = {
  readonly userId: string;
};

export type AuthAdminPort = {
  /** Creates the user and sends the provider's built-in invite email. */
  inviteUserByEmail(email: string): Promise<AuthAdminResult<InvitedUser>>;
  /** Removes a user. Used only to undo an invite whose staff profile could not be created. */
  deleteUser(userId: string): Promise<AuthAdminResult<undefined>>;
};

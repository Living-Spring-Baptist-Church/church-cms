// SMS, email, payment, monitoring and authentication adapters are exported from here (ADR-016).
// The auth administration adapter (src/auth-admin) needs the service role key, so it is used by edge
// functions only and is deliberately not exported here.
export type {
  AssuranceLevel,
  AuthCookie,
  AuthCookieOptions,
  AuthCookieStore,
  AuthFailureCode,
  AuthPort,
  AuthResult,
  AuthState,
  InviteAcceptanceFailureCode,
  PasswordCredentials,
  SignedInState,
  TotpEnrolment,
  TotpVerification,
} from "./auth/auth.port";
export { createSupabaseAuth, type CreateSupabaseAuthOptions } from "./auth/create-supabase-auth";

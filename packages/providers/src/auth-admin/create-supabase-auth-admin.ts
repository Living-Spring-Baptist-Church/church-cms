import { createClient } from "@supabase/supabase-js";

import type { AuthAdminPort } from "./auth-admin.port.ts";
import { createSupabaseAuthAdminPort } from "./supabase-auth-admin.adapter.ts";

export type CreateSupabaseAuthAdminOptions = {
  readonly supabaseUrl: string;
  /** Edge function secret only. Never pass it from a Next.js app (CLAUDE.md rule 8). */
  readonly serviceRoleKey: string;
};

/** Builds the auth administration port. The client keeps no session: every call uses the key. */
export function createSupabaseAuthAdmin(options: CreateSupabaseAuthAdminOptions): AuthAdminPort {
  const client = createClient(options.supabaseUrl, options.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return createSupabaseAuthAdminPort(client.auth.admin);
}

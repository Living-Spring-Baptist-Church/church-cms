import { createSupabaseAuthAdmin } from "../../../packages/providers/src/auth-admin/create-supabase-auth-admin.ts";
import { readFunctionEnvironment } from "../_shared/environment.ts";
import { createLogger } from "../_shared/logger.ts";
import { createInviteStaffHandler } from "./invite-staff.handler.ts";
import { createStaffGateway } from "./staff-gateway.ts";

const OPERATION = "invite-staff";

const environment = readFunctionEnvironment((name) => Deno.env.get(name));

Deno.serve(
  createInviteStaffHandler({
    authAdmin: createSupabaseAuthAdmin({
      supabaseUrl: environment.supabaseUrl,
      serviceRoleKey: environment.serviceRoleKey,
    }),
    createGateway: (accessToken, logger) =>
      createStaffGateway({
        supabaseUrl: environment.supabaseUrl,
        anonKey: environment.anonKey,
        accessToken,
        logger,
      }),
    createLogger: (requestId) => createLogger({ requestId, operation: OPERATION }),
  }),
);

import { z } from "zod";

// Supabase injects these into every edge function, locally and hosted. Checked once at startup.
const ENVIRONMENT_SCHEMA = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

const VARIABLE_NAMES = Object.keys(ENVIRONMENT_SCHEMA.shape);

export type FunctionEnvironment = {
  readonly supabaseUrl: string;
  readonly anonKey: string;
  readonly serviceRoleKey: string;
};

export type ReadVariable = (name: string) => string | undefined;

/** Throws naming the missing or invalid variables, never their values. */
export function readFunctionEnvironment(readVariable: ReadVariable): FunctionEnvironment {
  const parsed = ENVIRONMENT_SCHEMA.safeParse(
    Object.fromEntries(VARIABLE_NAMES.map((name) => [name, readVariable(name)])),
  );
  if (!parsed.success) {
    const invalidNames = parsed.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Invalid edge function environment: ${invalidNames.join(", ")}`);
  }
  return {
    supabaseUrl: parsed.data.SUPABASE_URL,
    anonKey: parsed.data.SUPABASE_ANON_KEY,
    serviceRoleKey: parsed.data.SUPABASE_SERVICE_ROLE_KEY,
  };
}

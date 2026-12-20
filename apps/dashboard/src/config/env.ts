import { z } from "zod";

const SUPABASE_URL_VARIABLE = "NEXT_PUBLIC_SUPABASE_URL";
const SUPABASE_ANON_KEY_VARIABLE = "NEXT_PUBLIC_SUPABASE_ANON_KEY";
const APP_ENV_VARIABLE = "APP_ENV";

export const APP_ENV_VALUES = ["local", "demo", "staging", "production"] as const;
export type AppEnv = (typeof APP_ENV_VALUES)[number];

const appEnvSchema = z.enum(APP_ENV_VALUES);

const publicEnvSchema = z.object({
  [SUPABASE_URL_VARIABLE]: z.url({
    error: `Missing or invalid environment variable ${SUPABASE_URL_VARIABLE}. See .env.example.`,
  }),
  [SUPABASE_ANON_KEY_VARIABLE]: z
    .string({
      error: `Missing environment variable ${SUPABASE_ANON_KEY_VARIABLE}. See .env.example.`,
    })
    .min(1, {
      error: `Missing environment variable ${SUPABASE_ANON_KEY_VARIABLE}. See .env.example.`,
    }),
});

export type PublicEnv = {
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
};

export function readPublicEnv(source: Readonly<Record<string, string | undefined>>): PublicEnv {
  const parsed = publicEnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => issue.message).join(" "));
  }
  return {
    supabaseUrl: parsed.data[SUPABASE_URL_VARIABLE],
    supabaseAnonKey: parsed.data[SUPABASE_ANON_KEY_VARIABLE],
  };
}

export function readAppEnv(source: Readonly<Record<string, string | undefined>>): AppEnv {
  const raw = source[APP_ENV_VARIABLE]?.trim();
  if (!raw) {
    return "local";
  }
  const parsed = appEnvSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `Invalid environment variable ${APP_ENV_VARIABLE}="${raw}". Expected one of: ${APP_ENV_VALUES.join(", ")}. See .env.example.`,
    );
  }
  return parsed.data;
}

export function isDemoEnvironment(
  source: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return readAppEnv(source) === "demo";
}

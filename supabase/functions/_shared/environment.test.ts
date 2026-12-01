import { describe, expect, it } from "vitest";

import { readFunctionEnvironment } from "./environment.ts";

const VALID_VARIABLES: Readonly<Record<string, string>> = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "admin-key",
};

describe("readFunctionEnvironment", () => {
  it("should return the configuration when every variable is set", () => {
    expect(readFunctionEnvironment((name) => VALID_VARIABLES[name])).toEqual({
      supabaseUrl: "http://127.0.0.1:54321",
      anonKey: "anon-key",
      serviceRoleKey: "admin-key",
    });
  });

  it("should name the missing variables without printing any value", () => {
    const readVariable = (name: string) =>
      name === "SUPABASE_URL" ? "not a url" : name === "SUPABASE_ANON_KEY" ? "anon-key" : undefined;

    expect(() => readFunctionEnvironment(readVariable)).toThrow(
      "Invalid edge function environment: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY",
    );
  });
});

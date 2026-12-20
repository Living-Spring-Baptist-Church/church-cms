import { describe, expect, it } from "vitest";

import { APP_ENV_VALUES, isDemoEnvironment, readAppEnv, readPublicEnv } from "./env";

describe("readPublicEnv", () => {
  it("should return the project url and anon key", () => {
    const env = readPublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
    });
    expect(env).toEqual({ supabaseUrl: "http://127.0.0.1:54321", supabaseAnonKey: "anon" });
  });

  it("should throw naming the missing variable", () => {
    expect(() => readPublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" })).toThrow(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    );
  });
});

describe("readAppEnv", () => {
  it("should default to local when APP_ENV is missing or whitespace", () => {
    expect(readAppEnv({})).toBe("local");
    expect(readAppEnv({ APP_ENV: "   " })).toBe("local");
  });

  it.each(APP_ENV_VALUES)("should accept valid APP_ENV value %s and trim whitespace", (value) => {
    expect(readAppEnv({ APP_ENV: `  ${value} ` })).toBe(value);
  });

  it("should throw naming APP_ENV when given an invalid value", () => {
    expect(() => readAppEnv({ APP_ENV: "preview" })).toThrow("APP_ENV");
  });
});

describe("isDemoEnvironment", () => {
  it("should return true only when APP_ENV is demo", () => {
    expect(isDemoEnvironment({ APP_ENV: "demo" })).toBe(true);
    expect(isDemoEnvironment({ APP_ENV: "local" })).toBe(false);
    expect(isDemoEnvironment({ APP_ENV: "staging" })).toBe(false);
    expect(isDemoEnvironment({ APP_ENV: "production" })).toBe(false);
    expect(isDemoEnvironment({})).toBe(false);
  });
});

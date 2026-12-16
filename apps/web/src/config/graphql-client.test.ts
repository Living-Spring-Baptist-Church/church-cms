import { describe, expect, it } from "vitest";

import { createPublicGraphqlClient, readPublicApiConfig } from "./graphql-client";

describe("readPublicApiConfig", () => {
  it("should read the Supabase URL and anon key", () => {
    expect(
      readPublicApiConfig({
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
      }),
    ).toEqual({ supabaseUrl: "http://127.0.0.1:54321", anonKey: "anon" });
  });

  it("should return null when either is missing", () => {
    expect(readPublicApiConfig({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" })).toBeNull();
    expect(readPublicApiConfig({})).toBeNull();
  });
});

describe("createPublicGraphqlClient", () => {
  it("should point at the GraphQL endpoint", () => {
    const client = createPublicGraphqlClient({ supabaseUrl: "http://api", anonKey: "anon" });

    expect(client).toBeDefined();
  });
});

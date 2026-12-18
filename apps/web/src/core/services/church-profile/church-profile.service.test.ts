import { describe, expect, it, vi } from "vitest";

import { DEFAULT_CHURCH_PROFILE, fetchChurchProfile } from "./church-profile.service";

const SUPABASE_URL = "http://127.0.0.1:54321";

vi.mock("@config/logger", () => ({ logWarning: vi.fn() }));

function clientReturning(result: unknown) {
  return { query: () => ({ toPromise: () => Promise.resolve(result) }) } as never;
}

function profileNode(logoPath: string | null) {
  return {
    data: {
      settingsCollection: { edges: [{ node: { id: "1", churchName: "Grace Chapel", logoPath } }] },
    },
  };
}

describe("fetchChurchProfile", () => {
  it("should return the name and the public logo URL", async () => {
    await expect(
      fetchChurchProfile(clientReturning(profileNode("logo-1.png")), SUPABASE_URL),
    ).resolves.toEqual({
      churchName: "Grace Chapel",
      logoUrl: `${SUPABASE_URL}/storage/v1/object/public/church-logo/logo-1.png`,
    });
  });

  it("should return no logo when none is set", async () => {
    await expect(
      fetchChurchProfile(clientReturning(profileNode(null)), SUPABASE_URL),
    ).resolves.toMatchObject({ logoUrl: null });
  });

  it("should fall back to the default when the read fails or the row is missing", async () => {
    await expect(
      fetchChurchProfile(clientReturning({ error: { message: "down" } }), SUPABASE_URL),
    ).resolves.toEqual(DEFAULT_CHURCH_PROFILE);
    await expect(
      fetchChurchProfile(
        clientReturning({ data: { settingsCollection: { edges: [] } } }),
        SUPABASE_URL,
      ),
    ).resolves.toEqual(DEFAULT_CHURCH_PROFILE);
  });
});

describe("loadChurchProfile", () => {
  it("should use the default when no backend is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const { loadChurchProfile } = await import("./church-profile.service");

    await expect(loadChurchProfile()).resolves.toEqual(DEFAULT_CHURCH_PROFILE);
    vi.unstubAllEnvs();
  });
});

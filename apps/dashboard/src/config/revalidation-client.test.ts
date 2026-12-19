import { describe, expect, it, vi } from "vitest";

import { readRevalidationConfig, revalidatePublicPages } from "./revalidation-client";

describe("readRevalidationConfig", () => {
  it("should normalize trailing slashes for valid http and https URLs", () => {
    expect(
      readRevalidationConfig({
        PUBLIC_SITE_URL: "https://example.church///",
        REVALIDATION_SECRET: "secret-123",
      }),
    ).toEqual({
      publicSiteUrl: "https://example.church",
      secret: "secret-123",
    });
  });

  it("should return null when either variable is missing, empty or not http/https", () => {
    expect(readRevalidationConfig({})).toBeNull();
    expect(
      readRevalidationConfig({
        PUBLIC_SITE_URL: "http://localhost:3001",
        REVALIDATION_SECRET: "   ",
      }),
    ).toBeNull();
    expect(
      readRevalidationConfig({
        PUBLIC_SITE_URL: "ftp://example.church",
        REVALIDATION_SECRET: "secret",
      }),
    ).toBeNull();
    expect(
      readRevalidationConfig({
        PUBLIC_SITE_URL: "not-a-url",
        REVALIDATION_SECRET: "secret",
      }),
    ).toBeNull();
  });
});

describe("revalidatePublicPages", () => {
  it("should skip when paths are empty or revalidation is not configured", async () => {
    const fetchImplementation = vi.fn<typeof fetch>();

    await expect(revalidatePublicPages([], { env: {}, fetchImplementation })).resolves.toEqual({
      ok: false,
      skipped: true,
    });
    await expect(revalidatePublicPages(["/"], { env: {}, fetchImplementation })).resolves.toEqual({
      ok: false,
      skipped: true,
    });
    expect(fetchImplementation).not.toHaveBeenCalled();
  });

  it("should post the bearer secret and paths to the public site endpoint", async () => {
    const fetchImplementation = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ revalidated: ["/"] }), { status: 200 }));

    const result = await revalidatePublicPages(["/history", "/"], {
      env: { PUBLIC_SITE_URL: "http://localhost:3001/", REVALIDATION_SECRET: "top-secret" },
      fetchImplementation,
    });

    expect(result).toEqual({ ok: true, skipped: false });
    expect(fetchImplementation).toHaveBeenCalledWith(
      "http://localhost:3001/api/revalidate",
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer top-secret",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ paths: ["/history", "/"] }),
      }),
    );
  });

  it("should return ok false without throwing on non-2xx responses", async () => {
    const fetchImplementation = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("nope", { status: 401 }));

    await expect(
      revalidatePublicPages(["/"], {
        env: { PUBLIC_SITE_URL: "http://localhost:3001", REVALIDATION_SECRET: "top-secret" },
        fetchImplementation,
      }),
    ).resolves.toEqual({ ok: false, skipped: false });
  });

  it("should return ok false without throwing on network errors", async () => {
    const fetchImplementation = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error("connection refused"));

    await expect(
      revalidatePublicPages(["/"], {
        env: { PUBLIC_SITE_URL: "http://localhost:3001", REVALIDATION_SECRET: "top-secret" },
        fetchImplementation,
      }),
    ).resolves.toEqual({ ok: false, skipped: false });
  });
});

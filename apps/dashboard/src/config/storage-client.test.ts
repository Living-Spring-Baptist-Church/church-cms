import { describe, expect, it, vi } from "vitest";

import { buildPublicObjectUrl, createStorageClient } from "./storage-client";

const SUPABASE_URL = "http://127.0.0.1:54321";
const LOGO = new Blob(["png"], { type: "image/png" });

function uploadWith(fetchImplementation: typeof fetch) {
  return createStorageClient({
    supabaseUrl: SUPABASE_URL,
    anonKey: "anon",
    accessToken: "token",
    fetchImplementation,
  }).upload({ bucket: "church-logo", path: "logo-1.png", file: LOGO });
}

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status });
}

describe("createStorageClient", () => {
  it("should upload as the signed-in user and return the path", async () => {
    const fetchImplementation = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({}, 200));

    await expect(uploadWith(fetchImplementation)).resolves.toEqual({
      ok: true,
      data: "logo-1.png",
    });
    const [url, init] = fetchImplementation.mock.calls[0] ?? [];
    expect(url).toBe(`${SUPABASE_URL}/storage/v1/object/church-logo/logo-1.png`);
    expect(init?.headers).toMatchObject({
      apikey: "anon",
      Authorization: "Bearer token",
      "Content-Type": "image/png",
    });
  });

  it("should read a refusal from the body status as forbidden", async () => {
    const fetchImplementation = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ statusCode: "403", message: "RLS" }, 400));

    const result = await uploadWith(fetchImplementation);

    expect(result).toMatchObject({ ok: false, error: { code: "forbidden" } });
  });

  it("should treat a rejected file as a validation failure", async () => {
    const fetchImplementation = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("not json", { status: 413 }));

    await expect(uploadWith(fetchImplementation)).resolves.toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
  });

  it("should treat a storage outage as a server failure", async () => {
    const fetchImplementation = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({}, 503));

    await expect(uploadWith(fetchImplementation)).resolves.toMatchObject({
      ok: false,
      error: { code: "server" },
    });
  });

  it("should report a network failure", async () => {
    const fetchImplementation = vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"));

    await expect(uploadWith(fetchImplementation)).resolves.toMatchObject({
      ok: false,
      error: { code: "network" },
    });
  });
});

describe("buildPublicObjectUrl", () => {
  it("should point at the public object path", () => {
    expect(buildPublicObjectUrl(SUPABASE_URL, "church-logo", "logo-1.png")).toBe(
      `${SUPABASE_URL}/storage/v1/object/public/church-logo/logo-1.png`,
    );
  });
});

import { describe, expect, it, vi } from "vitest";

import { buildPublicObjectUrl, createStorageClient } from "./storage-client";

const SUPABASE_URL = "http://127.0.0.1:54321";
const PHOTO = { bucket: "member-photos", path: "m-1/photo 1.png" };
const SIGNED_TARGET = { bucket: "member-photos", path: "m-1/a.png" };

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createClient(fetchImplementation: typeof fetch) {
  return createStorageClient({
    supabaseUrl: SUPABASE_URL,
    anonKey: "anon",
    accessToken: "token",
    fetchImplementation,
  });
}

describe("createStorageClient", () => {
  it("should upload the file as the user under its encoded path, never overwriting", async () => {
    const fetchImplementation = vi.fn<typeof fetch>(() =>
      Promise.resolve(jsonResponse({ Key: "x" }, 200)),
    );
    const file = new Blob(["png"], { type: "image/png" });

    await expect(createClient(fetchImplementation).upload(PHOTO, file)).resolves.toEqual({
      ok: true,
      data: undefined,
    });
    const [url, init] = fetchImplementation.mock.calls[0] ?? [];
    expect(url).toBe(`${SUPABASE_URL}/storage/v1/object/member-photos/m-1/photo%201.png`);
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      apikey: "anon",
      Authorization: "Bearer token",
      "Content-Type": "image/png",
      "x-upsert": "false",
    });
  });

  it("should return a full signed URL", async () => {
    const fetchImplementation = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        jsonResponse({ signedURL: "/object/sign/member-photos/m-1/a.png?token=t" }, 200),
      ),
    );

    await expect(
      createClient(fetchImplementation).createSignedUrl(SIGNED_TARGET, 600),
    ).resolves.toEqual({
      ok: true,
      data: `${SUPABASE_URL}/storage/v1/object/sign/member-photos/m-1/a.png?token=t`,
    });
    const [url, init] = fetchImplementation.mock.calls[0] ?? [];
    expect(url).toBe(`${SUPABASE_URL}/storage/v1/object/sign/member-photos/m-1/a.png`);
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      apikey: "anon",
      Authorization: "Bearer token",
      "Content-Type": "application/json",
    });
    expect(init?.body).toBe(JSON.stringify({ expiresIn: 600 }));
  });

  it("should fail as a server error when the signed URL response has an unexpected shape", async () => {
    const fetchImplementation = vi.fn<typeof fetch>(() => Promise.resolve(jsonResponse({}, 200)));

    const signed = await createClient(fetchImplementation).createSignedUrl(SIGNED_TARGET, 600);

    expect(signed.ok ? null : signed.error.code).toBe("server");
  });

  it("should delete the object by its path", async () => {
    const fetchImplementation = vi.fn<typeof fetch>(() => Promise.resolve(jsonResponse([], 200)));

    await expect(createClient(fetchImplementation).remove(PHOTO)).resolves.toEqual({
      ok: true,
      data: undefined,
    });
    const [url, init] = fetchImplementation.mock.calls[0] ?? [];
    expect(url).toBe(`${SUPABASE_URL}/storage/v1/object/member-photos`);
    expect(init?.method).toBe("DELETE");
    expect(init?.body).toBe(JSON.stringify({ prefixes: [PHOTO.path] }));
  });

  it("should classify a refused request by its status", async () => {
    const fetchImplementation = vi.fn<typeof fetch>(() =>
      Promise.resolve(jsonResponse({ message: "denied" }, 403)),
    );

    const uploaded = await createClient(fetchImplementation).upload(PHOTO, new Blob(["x"]));

    expect(uploaded.ok ? null : uploaded.error.code).toBe("forbidden");
  });

  it("should read a refusal from the body status as forbidden", async () => {
    const fetchImplementation = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ statusCode: "403", message: "RLS" }, 400));

    const result = await createClient(fetchImplementation).upload(PHOTO, new Blob(["x"]));

    expect(result).toMatchObject({ ok: false, error: { code: "forbidden" } });
  });

  it("should treat a rejected file as a validation failure", async () => {
    const fetchImplementation = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("not json", { status: 413 }));

    await expect(
      createClient(fetchImplementation).upload(PHOTO, new Blob(["x"])),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
  });

  it("should treat a storage outage as a server failure", async () => {
    const fetchImplementation = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({}, 503));

    await expect(
      createClient(fetchImplementation).upload(PHOTO, new Blob(["x"])),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "server" },
    });
  });

  it("should report a network failure", async () => {
    const fetchImplementation = vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"));

    const removed = await createClient(fetchImplementation).remove(PHOTO);

    expect(removed.ok ? null : removed.error.code).toBe("network");
  });
});

describe("buildPublicObjectUrl", () => {
  it("should point at the public object path", () => {
    expect(buildPublicObjectUrl(SUPABASE_URL, "church-logo", "logo-1.png")).toBe(
      `${SUPABASE_URL}/storage/v1/object/public/church-logo/logo-1.png`,
    );
  });
});

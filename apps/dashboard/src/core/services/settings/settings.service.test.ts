import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";

import { fetchChurchSettings, loadChurchBrand, loadChurchTimeZone } from "./settings.service";

const mocks = vi.hoisted(() => ({ runQuery: vi.fn(), error: vi.fn() }));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <TFunction>(callback: TFunction) => callback,
}));
vi.mock("@config/graphql-client", () => ({ runQuery: mocks.runQuery }));
vi.mock("@config/logger", () => ({ logger: { error: mocks.error } }));

const CLIENT = {} as never;
const NODE = {
  id: "1",
  churchName: "Grace Chapel",
  currency: "GHS",
  timeZone: "Europe/London",
  financeMode: "summary",
  logoPath: "logo-1.png",
  location: "Accra",
  updatedAt: "2026-12-16T10:00:00Z",
};

function respondWith(nodes: readonly unknown[]) {
  mocks.runQuery.mockResolvedValue({
    ok: true,
    data: { settingsCollection: { edges: nodes.map((node) => ({ node })) } },
  });
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  mocks.runQuery.mockReset();
});

describe("fetchChurchSettings", () => {
  it("should return the church profile", async () => {
    respondWith([NODE]);

    await expect(fetchChurchSettings(CLIENT)).resolves.toMatchObject({
      ok: true,
      data: { churchName: "Grace Chapel", timeZone: "Europe/London" },
    });
  });

  it("should return null when the row is missing", async () => {
    respondWith([]);

    await expect(fetchChurchSettings(CLIENT)).resolves.toEqual({ ok: true, data: null });
  });

  it("should log and return a failed read", async () => {
    mocks.runQuery.mockResolvedValue({ ok: false, error: createAppError("network", "down") });

    await expect(fetchChurchSettings(CLIENT)).resolves.toMatchObject({ ok: false });
    expect(mocks.error).toHaveBeenCalledOnce();
  });
});

describe("loadChurchTimeZone", () => {
  it("should use the configured zone", async () => {
    respondWith([NODE]);

    await expect(loadChurchTimeZone(CLIENT)).resolves.toBe("Europe/London");
  });

  it("should fall back to Africa/Accra when the read fails", async () => {
    mocks.runQuery.mockResolvedValue({ ok: false, error: createAppError("server", "boom") });

    await expect(loadChurchTimeZone(CLIENT)).resolves.toBe("Africa/Accra");
  });
});

describe("loadChurchBrand", () => {
  it("should build the public logo URL", async () => {
    respondWith([NODE]);

    await expect(loadChurchBrand(CLIENT)).resolves.toEqual({
      churchName: "Grace Chapel",
      logoUrl: "http://127.0.0.1:54321/storage/v1/object/public/church-logo/logo-1.png",
    });
  });

  it("should show no logo when none is set", async () => {
    respondWith([{ ...NODE, logoPath: null }]);

    await expect(loadChurchBrand(CLIENT)).resolves.toMatchObject({ logoUrl: null });
  });

  it("should fall back to the default name when there is no profile", async () => {
    respondWith([]);

    await expect(loadChurchBrand(CLIENT)).resolves.toEqual({
      churchName: "Living Spring Baptist Church",
      logoUrl: null,
    });
  });
});

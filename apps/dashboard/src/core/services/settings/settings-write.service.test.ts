import { UpdateChurchSettingsDocument } from "@lbc/db/dashboard";
import { describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";

import { updateChurchSettings, uploadChurchLogo } from "./settings-write.service";

const mocks = vi.hoisted(() => ({ runMutation: vi.fn() }));

vi.mock("@config/graphql-client", () => ({ runMutation: mocks.runMutation }));

const CLIENT = {} as never;
const SETTINGS = {
  churchName: "Grace Chapel",
  currency: "GHS" as const,
  timeZone: "Africa/Accra",
  financeMode: "summary" as const,
  logoPath: null,
  location: "Accra",
};

describe("uploadChurchLogo", () => {
  it("should upload into the logo bucket under a fresh name", async () => {
    const upload = vi.fn().mockResolvedValue({ ok: true, data: undefined });
    const storage = { upload, createSignedUrl: vi.fn(), remove: vi.fn() };
    const file = new File(["png"], "logo.png", { type: "image/png" });

    const result = await uploadChurchLogo(storage, file);

    expect(upload).toHaveBeenCalledWith(
      {
        bucket: "church-logo",
        path: expect.stringMatching(/^logo-[0-9a-f-]+\.png$/) as string,
      },
      file,
    );
    expect(result).toEqual({
      ok: true,
      data: expect.stringMatching(/^logo-[0-9a-f-]+\.png$/) as string,
    });
  });
});

describe("updateChurchSettings", () => {
  it("should send every field to the mutation", async () => {
    mocks.runMutation.mockResolvedValue({ ok: true, data: { updateChurchSettings: { id: "1" } } });

    await expect(updateChurchSettings(CLIENT, SETTINGS)).resolves.toEqual({
      ok: true,
      data: undefined,
    });
    expect(mocks.runMutation).toHaveBeenCalledWith({
      client: CLIENT,
      document: UpdateChurchSettingsDocument,
      variables: SETTINGS,
    });
  });

  it("should pass on a refused save", async () => {
    const error = createAppError("forbidden", "AUTH_FORBIDDEN");
    mocks.runMutation.mockResolvedValue({ ok: false, error });

    await expect(updateChurchSettings(CLIENT, SETTINGS)).resolves.toEqual({ ok: false, error });
  });

  it("should treat a null result as a server error", async () => {
    mocks.runMutation.mockResolvedValue({ ok: true, data: { updateChurchSettings: null } });

    await expect(updateChurchSettings(CLIENT, SETTINGS)).resolves.toMatchObject({
      ok: false,
      error: { code: "server" },
    });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";

import { saveChurchSettingsAction } from "./settings.actions";

const mocks = vi.hoisted(() => ({
  updateChurchSettings: vi.fn(),
  uploadChurchLogo: vi.fn(),
  requireStaff: vi.fn(),
  revalidatePath: vi.fn(),
  revalidatePublicPages: vi.fn(),
  warn: vi.fn(),
}));

vi.mock("@core/services/settings/settings-write.service", () => ({
  updateChurchSettings: mocks.updateChurchSettings,
  uploadChurchLogo: mocks.uploadChurchLogo,
}));
vi.mock("@config/revalidation-client", () => ({
  revalidatePublicPages: mocks.revalidatePublicPages,
}));
vi.mock("@core/auth/session", () => ({ requireStaff: mocks.requireStaff }));
vi.mock("@core/auth/request-context", () => ({
  readRequestId: () => Promise.resolve("request-1"),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@config/logger", () => ({ logger: { warn: mocks.warn } }));

const CLIENT = { name: "client" };
const STORAGE = { name: "storage" };
const SETTINGS = {
  churchName: " Grace Chapel ",
  currency: "GHS" as const,
  timeZone: "Africa/Accra",
  financeMode: "summary" as const,
  logoPath: "logo-old.png",
  location: " Independence Avenue ",
};
const LOGO = new File(["png"], "logo.png", { type: "image/png" });

function signInAs(roles: readonly string[]) {
  mocks.requireStaff.mockResolvedValue({ profile: { roles }, client: CLIENT, storage: STORAGE });
}

beforeEach(() => {
  signInAs(["super_admin"]);
  mocks.updateChurchSettings.mockResolvedValue({ ok: true, data: undefined });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("saveChurchSettingsAction", () => {
  it("should save the trimmed settings and keep the current logo", async () => {
    await expect(saveChurchSettingsAction({ settings: SETTINGS, logoFile: null })).resolves.toEqual(
      { ok: true, data: undefined },
    );
    expect(mocks.uploadChurchLogo).not.toHaveBeenCalled();
    expect(mocks.updateChurchSettings).toHaveBeenCalledWith(CLIENT, {
      ...SETTINGS,
      churchName: "Grace Chapel",
      location: "Independence Avenue",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(mocks.revalidatePublicPages).toHaveBeenCalledWith(["/"]);
  });

  it("should upload a new logo and save its path", async () => {
    mocks.uploadChurchLogo.mockResolvedValue({ ok: true, data: "logo-new.png" });

    await saveChurchSettingsAction({ settings: SETTINGS, logoFile: LOGO });

    expect(mocks.uploadChurchLogo).toHaveBeenCalledWith(STORAGE, LOGO);
    expect(mocks.updateChurchSettings).toHaveBeenCalledWith(
      CLIENT,
      expect.objectContaining({ logoPath: "logo-new.png" }),
    );
  });

  it("should stop with a plain message when the upload fails", async () => {
    mocks.uploadChurchLogo.mockResolvedValue({
      ok: false,
      error: createAppError("validation", "HTTP 413"),
    });

    const result = await saveChurchSettingsAction({ settings: SETTINGS, logoFile: LOGO });

    expect(result).toMatchObject({ ok: false, error: { code: "validation" } });
    expect(mocks.updateChurchSettings).not.toHaveBeenCalled();
  });

  it("should refuse a role other than super admin", async () => {
    signInAs(["secretary"]);

    const result = await saveChurchSettingsAction({ settings: SETTINGS, logoFile: null });

    expect(result).toMatchObject({ ok: false, error: { code: "forbidden" } });
    expect(mocks.updateChurchSettings).not.toHaveBeenCalled();
  });

  it("should reject invalid input before reading the session", async () => {
    const result = await saveChurchSettingsAction({
      settings: { ...SETTINGS, churchName: "" },
      logoFile: null,
    });

    expect(result).toMatchObject({ ok: false, error: { code: "validation" } });
    expect(mocks.requireStaff).not.toHaveBeenCalled();
  });

  it("should pass on a save the database refused", async () => {
    mocks.updateChurchSettings.mockResolvedValue({
      ok: false,
      error: createAppError("forbidden", "AUTH_FORBIDDEN"),
    });

    const result = await saveChurchSettingsAction({ settings: SETTINGS, logoFile: null });

    expect(result).toMatchObject({ ok: false, error: { code: "forbidden" } });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

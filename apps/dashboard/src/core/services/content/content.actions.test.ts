import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireStaffMock,
  revalidatePathMock,
  revalidatePublicPagesMock,
  loadChurchTimeZoneMock,
  uploadContentImageMock,
  createContentItemMock,
  updateContentItemMock,
  transitionContentStatusMock,
} = vi.hoisted(() => ({
  requireStaffMock: vi.fn(),
  revalidatePathMock: vi.fn(),
  revalidatePublicPagesMock: vi.fn(),
  loadChurchTimeZoneMock: vi.fn(),
  uploadContentImageMock: vi.fn(),
  createContentItemMock: vi.fn(),
  updateContentItemMock: vi.fn(),
  transitionContentStatusMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("@config/revalidation-client", () => ({
  revalidatePublicPages: revalidatePublicPagesMock,
}));
vi.mock("@core/auth/session", () => ({ requireStaff: requireStaffMock }));
vi.mock("@core/auth/request-context", () => ({
  readRequestId: vi.fn().mockResolvedValue("req-test-1"),
}));
vi.mock("@core/services/settings/settings.service", () => ({
  loadChurchTimeZone: loadChurchTimeZoneMock,
}));
vi.mock("@core/services/content/content-write.service", () => ({
  uploadContentImage: uploadContentImageMock,
  createContentItem: createContentItemMock,
  updateContentItem: updateContentItemMock,
  transitionContentStatus: transitionContentStatusMock,
}));

import { createAppError } from "@core/errors/app-error";

import { saveContentItemAction, transitionContentStatusAction } from "./content.actions";

const ITEM_ID = "c1000000-0000-4000-8000-000000000001";
const BASE_ITEM = {
  kind: "page" as const,
  title: "Our History",
  slug: "history",
  body: "Church story",
  imagePath: null,
  publishAt: "2026-12-20T09:00",
  expiresAt: "",
};

function mockSession(roles: readonly string[]) {
  requireStaffMock.mockResolvedValue({
    client: {},
    storage: {},
    profile: { id: "staff-1", fullName: "Demo", isActive: true, roles, hasUnrecognisedRole: false },
  });
}

describe("saveContentItemAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadChurchTimeZoneMock.mockResolvedValue("Africa/Accra");
  });

  it("should reject invalid payloads before hitting the session", async () => {
    const result = await saveContentItemAction({
      itemId: null,
      item: { ...BASE_ITEM, title: "" },
      imageFile: null,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("validation");
    }
    expect(requireStaffMock).not.toHaveBeenCalled();
  });

  it("should forbid users without content roles", async () => {
    mockSession(["usher"]);
    const result = await saveContentItemAction({
      itemId: null,
      item: BASE_ITEM,
      imageFile: null,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("forbidden");
    }
  });

  it("should upload image and create a draft item", async () => {
    mockSession(["content_editor"]);
    const file = new File(["bytes"], "photo.png", { type: "image/png" });
    uploadContentImageMock.mockResolvedValue({ ok: true, data: "content/1.png" });
    createContentItemMock.mockResolvedValue({ ok: true, data: ITEM_ID });

    const result = await saveContentItemAction({
      itemId: null,
      item: BASE_ITEM,
      imageFile: file,
    });

    expect(result).toEqual({ ok: true, data: ITEM_ID });
    expect(createContentItemMock).toHaveBeenCalledWith(
      expect.anything(),
      "staff-1",
      expect.objectContaining({
        imagePath: "content/1.png",
        publishAt: "2026-12-20T09:00:00.000Z",
        expiresAt: null,
      }),
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/content");
  });

  it("should update an existing draft and revalidate list and detail paths", async () => {
    mockSession(["secretary"]);
    updateContentItemMock.mockResolvedValue({ ok: true, data: undefined });

    const result = await saveContentItemAction({
      itemId: ITEM_ID,
      item: { ...BASE_ITEM, kind: "announcement", slug: "" },
      imageFile: null,
    });

    expect(result).toEqual({ ok: true, data: ITEM_ID });
    expect(updateContentItemMock).toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith("/content");
    expect(revalidatePathMock).toHaveBeenCalledWith(`/content/${ITEM_ID}`);
  });

  it("should return the upload error when image upload fails", async () => {
    mockSession(["content_editor"]);
    const file = new File(["bytes"], "photo.png", { type: "image/png" });
    uploadContentImageMock.mockResolvedValue({
      ok: false,
      error: createAppError("validation", "bad"),
    });

    const result = await saveContentItemAction({
      itemId: null,
      item: BASE_ITEM,
      imageFile: file,
    });
    expect(result.ok).toBe(false);
    expect(createContentItemMock).not.toHaveBeenCalled();
  });
});

describe("transitionContentStatusAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should deny approve to a content editor", async () => {
    mockSession(["content_editor"]);
    const result = await transitionContentStatusAction({ itemId: ITEM_ID, action: "approve" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("forbidden");
    }
    expect(transitionContentStatusMock).not.toHaveBeenCalled();
  });

  it("should revalidate affected public pages after publish", async () => {
    mockSession(["pastor"]);
    transitionContentStatusMock.mockResolvedValue({
      ok: true,
      data: {
        id: ITEM_ID,
        kind: "page",
        slug: "history",
        status: "published",
        publishAt: "2026-12-19T12:00:00.000Z",
        approvedBy: "staff-1",
      },
    });
    revalidatePublicPagesMock.mockResolvedValue({ ok: true, skipped: false });

    const result = await transitionContentStatusAction({ itemId: ITEM_ID, action: "publish" });

    expect(result).toEqual({ ok: true, data: { status: "published" } });
    expect(revalidatePathMock).toHaveBeenCalledWith("/content");
    expect(revalidatePathMock).toHaveBeenCalledWith(`/content/${ITEM_ID}`);
    expect(revalidatePublicPagesMock).toHaveBeenCalledWith(["/history", "/"]);
  });

  it("should not call public revalidation when submitting for review", async () => {
    mockSession(["content_editor"]);
    transitionContentStatusMock.mockResolvedValue({
      ok: true,
      data: {
        id: ITEM_ID,
        kind: "announcement",
        slug: null,
        status: "in_review",
        publishAt: null,
        approvedBy: null,
      },
    });

    const result = await transitionContentStatusAction({ itemId: ITEM_ID, action: "submit" });

    expect(result).toEqual({ ok: true, data: { status: "in_review" } });
    expect(revalidatePublicPagesMock).not.toHaveBeenCalled();
  });
});

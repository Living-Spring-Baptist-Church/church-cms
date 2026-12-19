import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StorageClient } from "@config/storage-client";
import { createAppError } from "@core/errors/app-error";

import {
  createContentItem,
  transitionContentStatus,
  updateContentItem,
  uploadContentImage,
} from "./content-write.service";

const mocks = vi.hoisted(() => ({ runMutation: vi.fn() }));

vi.mock("@config/graphql-client", () => ({ runMutation: mocks.runMutation }));

const CLIENT = {} as never;
const ITEM_ID = "c1000000-0000-4000-8000-000000000001";
const DRAFT_FIELDS = {
  kind: "announcement" as const,
  slug: "should-be-cleared",
  title: "Sunday Service",
  body: "Welcome",
  imagePath: null,
  publishAt: null,
  expiresAt: null,
};

beforeEach(() => {
  mocks.runMutation.mockReset();
});

describe("uploadContentImage", () => {
  it("should upload to content-media and return the generated relative path", async () => {
    const upload = vi.fn().mockResolvedValue({ ok: true, data: undefined });
    const storage: StorageClient = {
      upload,
      createSignedUrl: vi.fn(),
      remove: vi.fn(),
    };
    const file = new File(["img"], "banner.webp", { type: "image/webp" });

    const result = await uploadContentImage(storage, file);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toMatch(/^content\/.+\.webp$/);
      expect(upload).toHaveBeenCalledWith({ bucket: "content-media", path: result.data }, file);
    }
  });

  it("should propagate storage failures", async () => {
    const storage: StorageClient = {
      upload: vi.fn().mockResolvedValue({ ok: false, error: createAppError("forbidden", "no") }),
      createSignedUrl: vi.fn(),
      remove: vi.fn(),
    };
    const file = new File(["img"], "banner.png", { type: "image/png" });

    const result = await uploadContentImage(storage, file);
    expect(result.ok).toBe(false);
  });
});

describe("createContentItem and updateContentItem", () => {
  it("should clear slug for non-page kinds on create and return the created id", async () => {
    mocks.runMutation.mockResolvedValue({
      ok: true,
      data: {
        insertIntoContentItemsCollection: {
          affectedCount: 1,
          records: [{ id: ITEM_ID, kind: "announcement", slug: null, status: "draft" }],
        },
      },
    });
    const result = await createContentItem(CLIENT, "author-1", DRAFT_FIELDS);

    expect(result).toEqual({ ok: true, data: ITEM_ID });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: {
          object: expect.objectContaining({ authorId: "author-1", slug: null }) as unknown,
        },
      }),
    );
  });

  it("should return a server error when create returns no records", async () => {
    mocks.runMutation.mockResolvedValue({
      ok: true,
      data: { insertIntoContentItemsCollection: { affectedCount: 0, records: [] } },
    });
    const result = await createContentItem(CLIENT, "author-1", DRAFT_FIELDS);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("server");
    }
  });

  it("should treat affectedCount 0 on update as forbidden", async () => {
    mocks.runMutation.mockResolvedValue({
      ok: true,
      data: { updateContentItemsCollection: { affectedCount: 0, records: [] } },
    });
    const result = await updateContentItem(CLIENT, ITEM_ID, DRAFT_FIELDS);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("forbidden");
    }
  });

  it("should preserve slug for page items on update", async () => {
    mocks.runMutation.mockResolvedValue({
      ok: true,
      data: {
        updateContentItemsCollection: {
          affectedCount: 1,
          records: [{ id: ITEM_ID, kind: "page", slug: "history", status: "draft" }],
        },
      },
    });
    const result = await updateContentItem(CLIENT, ITEM_ID, {
      ...DRAFT_FIELDS,
      kind: "page",
      slug: "history",
    });
    expect(result).toEqual({ ok: true, data: undefined });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: {
          id: ITEM_ID,
          set: expect.objectContaining({ slug: "history" }) as unknown,
        },
      }),
    );
  });
});

describe("transitionContentStatus", () => {
  it.each([
    ["submit", "submitContentForReview", "in_review"],
    ["approve", "approveContent", "in_review"],
    ["publish", "publishContent", "published"],
    ["return_to_draft", "returnContentToDraft", "draft"],
    ["archive", "archiveContent", "archived"],
  ] as const)("should execute %s via %s", async (action, fieldName, status) => {
    const row = {
      id: ITEM_ID,
      kind: "announcement",
      slug: null,
      status,
      publishAt: null,
      approvedBy: null,
    };
    mocks.runMutation.mockResolvedValue({ ok: true, data: { [fieldName]: row } });
    await expect(transitionContentStatus(CLIENT, ITEM_ID, action)).resolves.toEqual({
      ok: true,
      data: row,
    });
  });

  it("should return a server error when the workflow mutation returns null", async () => {
    mocks.runMutation.mockResolvedValue({ ok: true, data: { publishContent: null } });
    const result = await transitionContentStatus(CLIENT, ITEM_ID, "publish");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("server");
    }
  });
});

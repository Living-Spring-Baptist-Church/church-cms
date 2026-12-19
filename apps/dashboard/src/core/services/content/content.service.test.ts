import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";

import { fetchContentItemById, fetchContentPage } from "./content.service";

const mocks = vi.hoisted(() => ({ runQuery: vi.fn(), error: vi.fn() }));

vi.mock("@config/graphql-client", () => ({ runQuery: mocks.runQuery }));
vi.mock("@config/logger", () => ({ logger: { error: mocks.error } }));

const CLIENT = {} as never;
const SAMPLE_NODE = {
  id: "c1000000-0000-4000-8000-000000000001",
  kind: "announcement" as const,
  slug: null,
  title: "Harvest Service",
  status: "published" as const,
  publishAt: "2026-09-01T00:00:00.000Z",
  expiresAt: null,
  authorId: "u1",
  approvedBy: "p1",
  createdAt: "2026-08-20T10:00:00.000Z",
  updatedAt: "2026-08-25T10:00:00.000Z",
  authorStaff: { fullName: "Demo Editor" },
  approvedByStaff: { fullName: "Demo Pastor" },
};

beforeEach(() => {
  mocks.runQuery.mockReset();
  mocks.error.mockReset();
});

describe("fetchContentPage", () => {
  it("should return mapped content rows and next cursor", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: true,
      data: {
        contentItemsCollection: {
          pageInfo: { hasNextPage: true, endCursor: "cursor-2" },
          edges: [{ node: SAMPLE_NODE }],
        },
      },
    });

    const result = await fetchContentPage(CLIENT, {
      kind: "announcement",
      status: "all",
      after: null,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.nextCursor).toBe("cursor-2");
      expect(result.data.rows[0]).toMatchObject({
        id: SAMPLE_NODE.id,
        title: "Harvest Service",
        authorName: "Demo Editor",
        approvedByName: "Demo Pastor",
      });
    }
  });

  it("should log and return an error result when the query fails", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: false,
      error: createAppError("forbidden", "AUTH_FORBIDDEN"),
    });

    const result = await fetchContentPage(CLIENT, { kind: "all", status: "all", after: null });
    expect(result.ok).toBe(false);
    expect(mocks.error).toHaveBeenCalledOnce();
  });
});

describe("fetchContentItemById", () => {
  it("should return the mapped detail when found and null when missing", async () => {
    mocks.runQuery.mockResolvedValueOnce({
      ok: true,
      data: {
        contentItemsCollection: {
          edges: [{ node: { ...SAMPLE_NODE, body: "Hello", imagePath: "content/a.png" } }],
        },
      },
    });
    mocks.runQuery.mockResolvedValueOnce({
      ok: true,
      data: { contentItemsCollection: { edges: [] } },
    });

    const found = await fetchContentItemById(CLIENT, SAMPLE_NODE.id);
    const missing = await fetchContentItemById(CLIENT, SAMPLE_NODE.id);

    expect(found.ok && found.data?.body).toBe("Hello");
    expect(found.ok && found.data?.imagePath).toBe("content/a.png");
    expect(missing).toEqual({ ok: true, data: null });
  });

  it("should return an error result when the detail query fails", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: false,
      error: createAppError("network", "offline"),
    });

    const result = await fetchContentItemById(CLIENT, SAMPLE_NODE.id);
    expect(result.ok).toBe(false);
  });
});

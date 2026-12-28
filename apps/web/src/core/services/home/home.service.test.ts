import {
  PublicServiceTimesDocument,
  PublishedAnnouncementsDocument,
  QuoteOfTheWeekDocument,
} from "@lbc/db";
import { describe, expect, it, vi } from "vitest";

import { EMPTY_HOME_PAGE_DATA, fetchHomePageData } from "./home.service";

const SUPABASE_URL = "http://127.0.0.1:54321";

vi.mock("@config/logger", () => ({ logWarning: vi.fn() }));

function createFakeClient(responses: ReadonlyMap<unknown, unknown>) {
  return {
    query: (document: unknown) => ({
      toPromise: () => Promise.resolve(responses.get(document)),
    }),
  } as never;
}

describe("fetchHomePageData", () => {
  it("should map the quote, announcements and service times", async () => {
    const client = createFakeClient(
      new Map<unknown, unknown>([
        [
          QuoteOfTheWeekDocument,
          {
            data: {
              contentItemsCollection: {
                edges: [
                  {
                    node: {
                      id: "q1",
                      title: "Psalm 23:1",
                      body: "The Lord is my shepherd.",
                      publishAt: "2026-09-28T00:00:00Z",
                    },
                  },
                ],
              },
            },
          },
        ],
        [
          PublishedAnnouncementsDocument,
          {
            data: {
              contentItemsCollection: {
                edges: [
                  {
                    node: {
                      id: "a1",
                      title: "Harvest Thanksgiving",
                      body: "Join us this Sunday.",
                      imagePath: "content/harvest.webp",
                      publishAt: "2026-10-12T00:00:00Z",
                      expiresAt: null,
                    },
                  },
                ],
              },
            },
          },
        ],
        [
          PublicServiceTimesDocument,
          {
            data: {
              serviceTimesCollection: {
                edges: [
                  {
                    node: {
                      id: "s1",
                      name: "Sunday First Service",
                      dayOfWeek: 7,
                      startsAtTime: "08:00:00",
                      type: "sunday",
                    },
                  },
                ],
              },
            },
          },
        ],
      ]),
    );

    await expect(fetchHomePageData(client, SUPABASE_URL)).resolves.toEqual({
      quote: {
        id: "q1",
        source: "Psalm 23:1",
        body: "The Lord is my shepherd.",
        publishAt: "2026-09-28T00:00:00Z",
      },
      announcements: [
        {
          id: "a1",
          title: "Harvest Thanksgiving",
          body: "Join us this Sunday.",
          imageUrl: `${SUPABASE_URL}/storage/v1/object/public/content-media/content/harvest.webp`,
          publishAt: "2026-10-12T00:00:00Z",
        },
      ],
      serviceTimes: [
        {
          id: "s1",
          name: "Sunday First Service",
          dayOfWeek: 7,
          startsAtTime: "08:00:00",
          type: "sunday",
        },
      ],
      hasError: false,
    });
  });

  it("should ignore quotes with empty body and preserve partial data when one query fails", async () => {
    const client = createFakeClient(
      new Map<unknown, unknown>([
        [
          QuoteOfTheWeekDocument,
          {
            data: {
              contentItemsCollection: {
                edges: [{ node: { id: "q2", title: "John 3:16", body: "   ", publishAt: null } }],
              },
            },
          },
        ],
        [PublishedAnnouncementsDocument, { error: { message: "boom" } }],
        [PublicServiceTimesDocument, { data: { serviceTimesCollection: { edges: [] } } }],
      ]),
    );

    await expect(fetchHomePageData(client, SUPABASE_URL)).resolves.toEqual({
      quote: null,
      announcements: [],
      serviceTimes: [],
      hasError: true,
    });
  });
});

describe("loadHomePageData", () => {
  it("should return empty sections when no backend is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const { loadHomePageData } = await import("./home.service");

    await expect(loadHomePageData()).resolves.toEqual(EMPTY_HOME_PAGE_DATA);
    vi.unstubAllEnvs();
  });
});

import { cache } from "react";
import {
  PublicServiceTimesDocument,
  PublishedAnnouncementsDocument,
  QuoteOfTheWeekDocument,
} from "@lbc/db";
import type { Client } from "@urql/core";

import { createPublicGraphqlClient, readPublicApiConfig } from "@config/graphql-client";
import { logWarning } from "@config/logger";
import { ANNOUNCEMENT_PAGE_LIMIT } from "@core/data/site.data";
import type {
  HomePageData,
  PublicAnnouncement,
  PublicQuote,
  PublicServiceTime,
} from "@core/types/home.types";
import { buildContentMediaUrl } from "@helpers/site.utils";

export const EMPTY_HOME_PAGE_DATA: HomePageData = {
  quote: null,
  announcements: [],
  serviceTimes: [],
  hasError: false,
};

async function fetchQuote(client: Client): Promise<{ ok: boolean; value: PublicQuote | null }> {
  const result = await client
    .query(QuoteOfTheWeekDocument, {}, { requestPolicy: "network-only" })
    .toPromise();
  if (result.error) {
    logWarning("Could not load quote of the week", result.error.message);
    return { ok: false, value: null };
  }
  const node = result.data?.contentItemsCollection.edges.at(0)?.node;
  if (node === undefined || node.body === null || node.body.trim() === "") {
    return { ok: true, value: null };
  }
  return {
    ok: true,
    value: { id: node.id, source: node.title, body: node.body, publishAt: node.publishAt },
  };
}

async function fetchAnnouncements(
  client: Client,
  supabaseUrl: string,
): Promise<{ ok: boolean; value: readonly PublicAnnouncement[] }> {
  const result = await client
    .query(
      PublishedAnnouncementsDocument,
      { limit: ANNOUNCEMENT_PAGE_LIMIT },
      { requestPolicy: "network-only" },
    )
    .toPromise();
  if (result.error) {
    logWarning("Could not load announcements", result.error.message);
    return { ok: false, value: [] };
  }
  const announcements = (result.data?.contentItemsCollection.edges ?? []).map(({ node }) => ({
    id: node.id,
    title: node.title,
    body: node.body,
    imageUrl: buildContentMediaUrl(supabaseUrl, node.imagePath),
    publishAt: node.publishAt,
  }));
  return { ok: true, value: announcements };
}

async function fetchServiceTimes(
  client: Client,
): Promise<{ ok: boolean; value: readonly PublicServiceTime[] }> {
  const result = await client
    .query(PublicServiceTimesDocument, {}, { requestPolicy: "network-only" })
    .toPromise();
  if (result.error) {
    logWarning("Could not load public service times", result.error.message);
    return { ok: false, value: [] };
  }
  const serviceTimes = (result.data?.serviceTimesCollection.edges ?? []).map(({ node }) => ({
    id: node.id,
    name: node.name,
    dayOfWeek: node.dayOfWeek,
    startsAtTime: node.startsAtTime,
    type: node.type,
  }));
  return { ok: true, value: serviceTimes };
}

/** Reads the quote, active announcements and active service times as the anonymous role. */
export async function fetchHomePageData(
  client: Client,
  supabaseUrl: string,
): Promise<HomePageData> {
  const [quoteResult, announcementsResult, serviceTimesResult] = await Promise.all([
    fetchQuote(client),
    fetchAnnouncements(client, supabaseUrl),
    fetchServiceTimes(client),
  ]);
  return {
    quote: quoteResult.value,
    announcements: announcementsResult.value,
    serviceTimes: serviceTimesResult.value,
    hasError: !quoteResult.ok || !announcementsResult.ok || !serviceTimesResult.ok,
  };
}

/** Loads home page data once per render pass. Without a backend it returns empty sections. */
export const loadHomePageData = cache(async (): Promise<HomePageData> => {
  const config = readPublicApiConfig(process.env);
  if (config === null) {
    return EMPTY_HOME_PAGE_DATA;
  }
  return fetchHomePageData(createPublicGraphqlClient(config), config.supabaseUrl);
});

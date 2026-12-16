import { ChurchProfileDocument } from "@lbc/db";
import type { Client } from "@urql/core";

import { createPublicGraphqlClient, readPublicApiConfig } from "@config/graphql-client";
import { logWarning } from "@config/logger";
import { SITE_COPY } from "@core/copy/site.copy";
import type { ChurchProfile } from "@core/types/church-profile.types";

const LOGO_PUBLIC_PATH = "/storage/v1/object/public/church-logo";

export const DEFAULT_CHURCH_PROFILE: ChurchProfile = {
  churchName: SITE_COPY.title,
  logoUrl: null,
};

/** Reads the church name and logo as the anonymous role. Falls back to the default name and mark. */
export async function fetchChurchProfile(
  client: Client,
  supabaseUrl: string,
): Promise<ChurchProfile> {
  const result = await client
    .query(ChurchProfileDocument, {}, { requestPolicy: "network-only" })
    .toPromise();
  if (result.error) {
    logWarning("Could not load the church profile", result.error.message);
    return DEFAULT_CHURCH_PROFILE;
  }
  const node = result.data?.settingsCollection.edges.at(0)?.node;
  if (node === undefined) {
    return DEFAULT_CHURCH_PROFILE;
  }
  return {
    churchName: node.churchName,
    logoUrl: node.logoPath === null ? null : `${supabaseUrl}${LOGO_PUBLIC_PATH}/${node.logoPath}`,
  };
}

/** The profile for the site header. Without a configured backend the site shows the default name and mark. */
export async function loadChurchProfile(): Promise<ChurchProfile> {
  const config = readPublicApiConfig(process.env);
  if (config === null) {
    return DEFAULT_CHURCH_PROFILE;
  }
  return fetchChurchProfile(createPublicGraphqlClient(config), config.supabaseUrl);
}

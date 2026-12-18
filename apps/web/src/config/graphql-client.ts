import { Client, cacheExchange, fetchExchange } from "@urql/core";

const GRAPHQL_PATH = "/graphql/v1";

export type PublicApiConfig = {
  readonly supabaseUrl: string;
  readonly anonKey: string;
};

/** Reads the public API settings, or null when the site runs without a backend configured. */
export function readPublicApiConfig(
  source: Readonly<Record<string, string | undefined>>,
): PublicApiConfig | null {
  const supabaseUrl = source.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = source.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return null;
  }
  return { supabaseUrl, anonKey };
}

/** The public site's GraphQL client. It runs as the anonymous role, so it only sees published data. */
export function createPublicGraphqlClient(config: PublicApiConfig): Client {
  return new Client({
    url: `${config.supabaseUrl}${GRAPHQL_PATH}`,
    exchanges: [cacheExchange, fetchExchange],
    preferGetMethod: false,
    fetchOptions: {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${config.anonKey}` },
    },
  });
}

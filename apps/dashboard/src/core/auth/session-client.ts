import type { Client } from "@urql/core";

import { readPublicEnv } from "@config/env";
import { createEdgeFunctionClient, type EdgeFunctionClient } from "@config/edge-function-client";
import { createGraphqlClient } from "@config/graphql-client";
import { createStorageClient, type StorageClient } from "@config/storage-client";

/** A GraphQL client that acts as the signed-in user, so row level security applies. */
export function createSessionGraphqlClient(accessToken: string): Client {
  const { supabaseUrl, supabaseAnonKey } = readPublicEnv(process.env);
  return createGraphqlClient({
    supabaseUrl,
    anonKey: supabaseAnonKey,
    getAccessToken: () => Promise.resolve(accessToken),
  });
}

/** An edge function client that acts as the signed-in user. Server side only. */
export function createSessionEdgeFunctionClient(accessToken: string): EdgeFunctionClient {
  const { supabaseUrl, supabaseAnonKey } = readPublicEnv(process.env);
  return createEdgeFunctionClient({ supabaseUrl, anonKey: supabaseAnonKey, accessToken });
}

/** A Storage client that acts as the signed-in user, so the bucket policies apply. Server side only. */
export function createSessionStorageClient(accessToken: string): StorageClient {
  const { supabaseUrl, supabaseAnonKey } = readPublicEnv(process.env);
  return createStorageClient({ supabaseUrl, anonKey: supabaseAnonKey, accessToken });
}

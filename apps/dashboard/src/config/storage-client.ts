import { z } from "zod";

import { createAppError, type AppError, type Result } from "@core/errors/app-error";
import { classifyHttpStatus } from "@core/errors/backend-error-codes";

const STORAGE_PATH = "/storage/v1";
const API_KEY_HEADER = "apikey";
const AUTHORIZATION_HEADER = "Authorization";
const CONTENT_TYPE_HEADER = "Content-Type";
const UPSERT_HEADER = "x-upsert";
const JSON_CONTENT_TYPE = "application/json";
const BEARER_PREFIX = "Bearer";

const SIGNED_URL_SCHEMA = z.object({ signedURL: z.string().min(1) });

export type StorageClientOptions = {
  readonly supabaseUrl: string;
  readonly anonKey: string;
  /** The signed-in user's access token, so the storage policies run as that user. */
  readonly accessToken: string;
  readonly fetchImplementation?: typeof fetch;
};

export type StorageObject = {
  readonly bucket: string;
  /** The object path inside the bucket, for example <member id>/<file>. */
  readonly path: string;
};

export type StorageClient = {
  upload(target: StorageObject, file: Blob): Promise<Result<undefined>>;
  createSignedUrl(target: StorageObject, expiresInSeconds: number): Promise<Result<string>>;
  remove(target: StorageObject): Promise<Result<undefined>>;
};

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

/**
 * Supabase Storage over its REST API, from the server only. Like the GraphQL client it sends the anon
 * key and the user's token, so the bucket policies decide, and every failure becomes one typed AppError.
 */
export function createStorageClient(options: StorageClientOptions): StorageClient {
  const { supabaseUrl, anonKey, accessToken, fetchImplementation = fetch } = options;
  const storageUrl = `${supabaseUrl}${STORAGE_PATH}`;
  const authHeaders = {
    [API_KEY_HEADER]: anonKey,
    [AUTHORIZATION_HEADER]: `${BEARER_PREFIX} ${accessToken}`,
  };

  async function send(url: string, init: RequestInit): Promise<Result<Response>> {
    try {
      const response = await fetchImplementation(url, init);
      if (!response.ok) {
        const failure: AppError = createAppError(
          classifyHttpStatus(response.status),
          `Storage responded with HTTP ${String(response.status)}`,
        );
        return { ok: false, error: failure };
      }
      return { ok: true, data: response };
    } catch (error) {
      return { ok: false, error: createAppError("network", String(error)) };
    }
  }

  async function upload(target: StorageObject, file: Blob): Promise<Result<undefined>> {
    const sent = await send(`${storageUrl}/object/${target.bucket}/${encodePath(target.path)}`, {
      method: "POST",
      headers: { ...authHeaders, [CONTENT_TYPE_HEADER]: file.type, [UPSERT_HEADER]: "false" },
      body: file,
    });
    return sent.ok ? { ok: true, data: undefined } : sent;
  }

  async function createSignedUrl(
    target: StorageObject,
    expiresInSeconds: number,
  ): Promise<Result<string>> {
    const sent = await send(
      `${storageUrl}/object/sign/${target.bucket}/${encodePath(target.path)}`,
      {
        method: "POST",
        headers: { ...authHeaders, [CONTENT_TYPE_HEADER]: JSON_CONTENT_TYPE },
        body: JSON.stringify({ expiresIn: expiresInSeconds }),
      },
    );
    if (!sent.ok) {
      return sent;
    }
    const parsed = SIGNED_URL_SCHEMA.safeParse(await sent.data.json().catch(() => undefined));
    if (!parsed.success) {
      return { ok: false, error: createAppError("server", "Unexpected signed URL response shape") };
    }
    return { ok: true, data: `${storageUrl}${parsed.data.signedURL}` };
  }

  async function remove(target: StorageObject): Promise<Result<undefined>> {
    const sent = await send(`${storageUrl}/object/${target.bucket}`, {
      method: "DELETE",
      headers: { ...authHeaders, [CONTENT_TYPE_HEADER]: JSON_CONTENT_TYPE },
      body: JSON.stringify({ prefixes: [target.path] }),
    });
    return sent.ok ? { ok: true, data: undefined } : sent;
  }

  return { upload, createSignedUrl, remove };
}

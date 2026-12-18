import { z } from "zod";

import { createAppError, type AppError, type Result } from "@core/errors/app-error";
import { classifyHttpStatus } from "@core/errors/backend-error-codes";

const STORAGE_PATH = "/storage/v1";
const OBJECT_PATH = "/storage/v1/object";
const PUBLIC_OBJECT_PATH = `${OBJECT_PATH}/public`;
const API_KEY_HEADER = "apikey";
const AUTHORIZATION_HEADER = "Authorization";
const CONTENT_TYPE_HEADER = "Content-Type";
const UPSERT_HEADER = "x-upsert";
const JSON_CONTENT_TYPE = "application/json";
const BEARER_PREFIX = "Bearer";

const HTTP_BAD_REQUEST = 400;
const HTTP_SERVER_ERROR = 500;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

const SIGNED_URL_SCHEMA = z.object({ signedURL: z.string().min(1) });
const ERROR_BODY_SCHEMA = z.object({ statusCode: z.coerce.number() });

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

export interface StorageClient {
  upload(target: StorageObject, file: Blob): Promise<Result<undefined>>;
  createSignedUrl(target: StorageObject, expiresInSeconds: number): Promise<Result<string>>;
  remove(target: StorageObject): Promise<Result<undefined>>;
}

/** The public URL of an object in a public bucket. */
export function buildPublicObjectUrl(supabaseUrl: string, bucket: string, path: string): string {
  return `${supabaseUrl}${PUBLIC_OBJECT_PATH}/${bucket}/${path}`;
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

// Storage answers some refusals as HTTP 400 with the real status in the body.
async function readStatus(response: Response): Promise<number> {
  try {
    const parsed = ERROR_BODY_SCHEMA.safeParse(await response.json());
    return parsed.success ? parsed.data.statusCode : response.status;
  } catch {
    return response.status;
  }
}

function classifyStorageStatus(status: number, detail: string): AppError {
  if (status === HTTP_UNAUTHORIZED || status === HTTP_FORBIDDEN) {
    return createAppError(classifyHttpStatus(status), detail);
  }
  const isRejectedFile = status >= HTTP_BAD_REQUEST && status < HTTP_SERVER_ERROR;
  return createAppError(isRejectedFile ? "validation" : "server", detail);
}

/**
 * Supabase Storage over its REST API, from the server only. Like the GraphQL client it sends the anon
 * key and the user's token, so the bucket policies decide, and every failure becomes one typed AppError.
 */
export function createStorageClient(options: StorageClientOptions): StorageClient {
  const { supabaseUrl, anonKey, accessToken, fetchImplementation = fetch } = options;
  const authHeaders = {
    [API_KEY_HEADER]: anonKey,
    [AUTHORIZATION_HEADER]: `${BEARER_PREFIX} ${accessToken}`,
  };

  async function send(url: string, init: RequestInit): Promise<Result<Response>> {
    try {
      const response = await fetchImplementation(url, init);
      if (!response.ok) {
        // Storage may answer a refusal with HTTP 400 and the real status in the body.
        const status = await readStatus(response);
        const detail = `Storage responded with HTTP ${String(status)}`;
        return { ok: false, error: classifyStorageStatus(status, detail) };
      }
      return { ok: true, data: response };
    } catch (error) {
      return { ok: false, error: createAppError("network", String(error)) };
    }
  }

  async function upload(target: StorageObject, file: Blob): Promise<Result<undefined>> {
    const sent = await send(
      `${supabaseUrl}${OBJECT_PATH}/${target.bucket}/${encodePath(target.path)}`,
      {
        method: "POST",
        headers: { ...authHeaders, [CONTENT_TYPE_HEADER]: file.type, [UPSERT_HEADER]: "false" },
        body: file,
      },
    );
    return sent.ok ? { ok: true, data: undefined } : sent;
  }

  async function createSignedUrl(
    target: StorageObject,
    expiresInSeconds: number,
  ): Promise<Result<string>> {
    const sent = await send(
      `${supabaseUrl}${STORAGE_PATH}/object/sign/${target.bucket}/${encodePath(target.path)}`,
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
    return { ok: true, data: `${supabaseUrl}${STORAGE_PATH}${parsed.data.signedURL}` };
  }

  async function remove(target: StorageObject): Promise<Result<undefined>> {
    const sent = await send(`${supabaseUrl}${OBJECT_PATH}/${target.bucket}`, {
      method: "DELETE",
      headers: { ...authHeaders, [CONTENT_TYPE_HEADER]: JSON_CONTENT_TYPE },
      body: JSON.stringify({ prefixes: [target.path] }),
    });
    return sent.ok ? { ok: true, data: undefined } : sent;
  }

  return { upload, createSignedUrl, remove };
}

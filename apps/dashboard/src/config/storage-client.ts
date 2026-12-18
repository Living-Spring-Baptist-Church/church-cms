import { z } from "zod";

import { createAppError, type AppError, type Result } from "@core/errors/app-error";
import { classifyHttpStatus } from "@core/errors/backend-error-codes";

const OBJECT_PATH = "/storage/v1/object";
const PUBLIC_OBJECT_PATH = `${OBJECT_PATH}/public`;
const HTTP_BAD_REQUEST = 400;
const HTTP_SERVER_ERROR = 500;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

// Storage answers some refusals as HTTP 400 with the real status in the body.
const ERROR_BODY_SCHEMA = z.object({ statusCode: z.coerce.number() });

export type StorageClientOptions = {
  readonly supabaseUrl: string;
  readonly anonKey: string;
  /** The signed-in user's access token, so storage policies apply to that user. */
  readonly accessToken: string;
  readonly fetchImplementation?: typeof fetch;
};

export type StorageUploadRequest = {
  readonly bucket: string;
  readonly path: string;
  readonly file: Blob;
};

export type StorageClient = {
  /** Uploads a new object and returns its path in the bucket. Never overwrites. */
  upload(request: StorageUploadRequest): Promise<Result<string>>;
};

/** The public URL of an object in a public bucket. */
export function buildPublicObjectUrl(supabaseUrl: string, bucket: string, path: string): string {
  return `${supabaseUrl}${PUBLIC_OBJECT_PATH}/${bucket}/${path}`;
}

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
 * Talks to Supabase Storage over its REST API from the server only. Like the GraphQL client it sends
 * the anon key and the user's token, so storage policies apply, and turns every failure into an AppError.
 */
export function createStorageClient(options: StorageClientOptions): StorageClient {
  const { supabaseUrl, anonKey, accessToken, fetchImplementation = fetch } = options;

  async function upload(request: StorageUploadRequest): Promise<Result<string>> {
    let response: Response;
    try {
      response = await fetchImplementation(
        `${supabaseUrl}${OBJECT_PATH}/${request.bucket}/${request.path}`,
        {
          method: "POST",
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": request.file.type,
          },
          body: request.file,
        },
      );
    } catch (error) {
      return { ok: false, error: createAppError("network", String(error)) };
    }
    if (!response.ok) {
      const status = await readStatus(response);
      const detail = `Storage upload responded with HTTP ${String(status)}`;
      return { ok: false, error: classifyStorageStatus(status, detail) };
    }
    return { ok: true, data: request.path };
  }

  return { upload };
}

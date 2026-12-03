import { z } from "zod";

import { createAppError, type AppError, type Result } from "@core/errors/app-error";
import { classifyBackendCode, classifyHttpStatus } from "@core/errors/backend-error-codes";

const FUNCTIONS_PATH = "/functions/v1";
const API_KEY_HEADER = "apikey";
const AUTHORIZATION_HEADER = "Authorization";
const CONTENT_TYPE_HEADER = "Content-Type";
const JSON_CONTENT_TYPE = "application/json";
const BEARER_PREFIX = "Bearer";
const POST_METHOD = "POST";

const ERROR_BODY_SCHEMA = z.object({ error: z.object({ code: z.string() }) });

export type EdgeFunctionClientOptions = {
  readonly supabaseUrl: string;
  readonly anonKey: string;
  /** The signed-in user's access token, so the function acts as that user. */
  readonly accessToken: string;
  readonly fetchImplementation?: typeof fetch;
};

export type EdgeFunctionRequest<TData> = {
  readonly functionName: string;
  readonly body: unknown;
  readonly responseSchema: z.ZodType<TData>;
};

export type EdgeFunctionClient = {
  invoke<TData>(request: EdgeFunctionRequest<TData>): Promise<Result<TData>>;
};

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function classifyFailedResponse(response: Response, payload: unknown): AppError {
  const errorBody = ERROR_BODY_SCHEMA.safeParse(payload);
  const detail = `Edge function responded with HTTP ${String(response.status)}`;
  if (errorBody.success) {
    return createAppError(
      classifyBackendCode(errorBody.data.error.code),
      `${detail}: ${errorBody.data.error.code}`,
    );
  }
  return createAppError(classifyHttpStatus(response.status), detail);
}

/**
 * Calls Supabase edge functions from the server only (they open no CORS). Like the GraphQL client it
 * sends the anon key and the user's token, and turns every failure into one typed AppError.
 */
export function createEdgeFunctionClient(options: EdgeFunctionClientOptions): EdgeFunctionClient {
  const { supabaseUrl, anonKey, accessToken, fetchImplementation = fetch } = options;

  async function invoke<TData>(request: EdgeFunctionRequest<TData>): Promise<Result<TData>> {
    let response: Response;
    try {
      response = await fetchImplementation(
        `${supabaseUrl}${FUNCTIONS_PATH}/${request.functionName}`,
        {
          method: POST_METHOD,
          headers: {
            [API_KEY_HEADER]: anonKey,
            [AUTHORIZATION_HEADER]: `${BEARER_PREFIX} ${accessToken}`,
            [CONTENT_TYPE_HEADER]: JSON_CONTENT_TYPE,
          },
          body: JSON.stringify(request.body),
        },
      );
    } catch (error) {
      return { ok: false, error: createAppError("network", String(error)) };
    }
    const payload = await readJson(response);
    if (!response.ok) {
      return { ok: false, error: classifyFailedResponse(response, payload) };
    }
    const parsed = request.responseSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: createAppError("server", `Unexpected ${request.functionName} response shape`),
      };
    }
    return { ok: true, data: parsed.data };
  }

  return { invoke };
}

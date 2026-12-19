import { timingSafeEqual } from "node:crypto";

const BEARER_PREFIX = "Bearer ";
const MAX_REVALIDATION_PATH_LENGTH = 120;
const MAX_REVALIDATION_PATHS = 10;
const SAFE_PATH_PATTERN = /^\/[a-z0-9/-]*$/;

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_SERVICE_UNAVAILABLE = 503;

export type RevalidationResult =
  | { readonly status: typeof HTTP_OK; readonly revalidated: readonly string[] }
  | {
      readonly status:
        typeof HTTP_BAD_REQUEST | typeof HTTP_UNAUTHORIZED | typeof HTTP_SERVICE_UNAVAILABLE;
      readonly error: string;
    };

export type ProcessRevalidationOptions = {
  readonly authorizationHeader: string | null;
  readonly body: unknown;
  readonly expectedSecret: string | undefined;
  readonly revalidatePath: (path: string) => void;
};

/** Checks that a path is a clean lowercase site-relative route with no traversal or double slash. */
export function isValidRevalidationPath(candidate: string): boolean {
  if (candidate.length === 0 || candidate.length > MAX_REVALIDATION_PATH_LENGTH) {
    return false;
  }
  if (candidate.includes("..") || candidate.includes("//")) {
    return false;
  }
  return SAFE_PATH_PATTERN.test(candidate);
}

function isValidPathList(rawPaths: unknown): rawPaths is string[] {
  return (
    Array.isArray(rawPaths) && rawPaths.length > 0 && rawPaths.length <= MAX_REVALIDATION_PATHS
  );
}

function dedupeValidPaths(rawPaths: readonly unknown[]): readonly string[] | null {
  const uniquePaths = new Set<string>();
  for (const entry of rawPaths) {
    if (typeof entry !== "string" || !isValidRevalidationPath(entry)) {
      return null;
    }
    uniquePaths.add(entry);
  }
  return [...uniquePaths];
}

/** Extracts 1 to 10 unique valid paths from the request body, or null if invalid. */
export function parseRevalidationPayload(body: unknown): readonly string[] | null {
  if (typeof body !== "object" || body === null || !("paths" in body)) {
    return null;
  }
  if (!isValidPathList(body.paths)) {
    return null;
  }
  return dedupeValidPaths(body.paths);
}

/** Verifies the Bearer token against the configured secret using a constant-time comparison. */
export function isAuthorizedRevalidationRequest(
  authorizationHeader: string | null,
  expectedSecret: string,
): boolean {
  if (authorizationHeader === null || !authorizationHeader.startsWith(BEARER_PREFIX)) {
    return false;
  }
  const providedSecret = authorizationHeader.slice(BEARER_PREFIX.length);
  const providedBuffer = Buffer.from(providedSecret, "utf8");
  const expectedBuffer = Buffer.from(expectedSecret, "utf8");
  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }
  return timingSafeEqual(providedBuffer, expectedBuffer);
}

/** Validates authorization and paths, then triggers Next.js on-demand revalidation for each path. */
export function processRevalidationRequest({
  authorizationHeader,
  body,
  expectedSecret,
  revalidatePath,
}: ProcessRevalidationOptions): RevalidationResult {
  if (expectedSecret === undefined || expectedSecret.trim() === "") {
    return { status: HTTP_SERVICE_UNAVAILABLE, error: "Revalidation is not configured." };
  }
  if (!isAuthorizedRevalidationRequest(authorizationHeader, expectedSecret)) {
    return { status: HTTP_UNAUTHORIZED, error: "Unauthorized." };
  }
  const paths = parseRevalidationPayload(body);
  if (paths === null) {
    return { status: HTTP_BAD_REQUEST, error: "Invalid revalidation paths." };
  }
  for (const path of paths) {
    revalidatePath(path);
  }
  return { status: HTTP_OK, revalidated: paths };
}

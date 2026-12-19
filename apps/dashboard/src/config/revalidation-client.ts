import { logger } from "@config/logger";

const REVALIDATE_ENDPOINT = "/api/revalidate";
const REVALIDATION_TIMEOUT_MS = 5_000;
const PUBLIC_SITE_URL_ENV = "PUBLIC_SITE_URL";
const REVALIDATION_SECRET_ENV = "REVALIDATION_SECRET";

export type RevalidationConfig = {
  readonly publicSiteUrl: string;
  readonly secret: string;
};

export type RevalidationOutcome = {
  readonly ok: boolean;
  readonly skipped: boolean;
};

export type RevalidatePublicPagesOptions = {
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly fetchImplementation?: typeof fetch;
};

function normalizeBaseUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/** Reads server-only revalidation settings, or null when either variable is absent or invalid. */
export function readRevalidationConfig(
  source: Readonly<Record<string, string | undefined>>,
): RevalidationConfig | null {
  const rawUrl = source[PUBLIC_SITE_URL_ENV]?.trim() ?? "";
  const secret = source[REVALIDATION_SECRET_ENV]?.trim() ?? "";
  if (rawUrl === "" || secret === "") {
    return null;
  }
  const publicSiteUrl = normalizeBaseUrl(rawUrl);
  if (publicSiteUrl === null) {
    return null;
  }
  return { publicSiteUrl, secret };
}

/**
 * Triggers on-demand revalidation on the public site after publishing or unpublishing content.
 * Never throws so a temporary public-site outage does not roll back a saved database transition.
 */
export async function revalidatePublicPages(
  paths: readonly string[],
  options: RevalidatePublicPagesOptions = {},
): Promise<RevalidationOutcome> {
  if (paths.length === 0) {
    return { ok: false, skipped: true };
  }
  const config = readRevalidationConfig(options.env ?? process.env);
  if (config === null) {
    logger.info("Skipping public page revalidation: not configured", { pathCount: paths.length });
    return { ok: false, skipped: true };
  }
  const fetchImplementation = options.fetchImplementation ?? fetch;
  try {
    const response = await fetchImplementation(`${config.publicSiteUrl}${REVALIDATE_ENDPOINT}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ paths }),
      signal: AbortSignal.timeout(REVALIDATION_TIMEOUT_MS),
    });
    if (!response.ok) {
      logger.warn("Public page revalidation failed", {
        status: response.status,
        paths: paths.join(","),
      });
      return { ok: false, skipped: false };
    }
    return { ok: true, skipped: false };
  } catch (error) {
    logger.warn("Could not reach public site for revalidation", {
      detail: error instanceof Error ? error.message : String(error),
      paths: paths.join(","),
    });
    return { ok: false, skipped: false };
  }
}

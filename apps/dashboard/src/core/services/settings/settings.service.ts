import { cache } from "react";
import { ChurchSettingsDocument } from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { readPublicEnv } from "@config/env";
import { logger } from "@config/logger";
import { runQuery } from "@config/graphql-client";
import { buildPublicObjectUrl } from "@config/storage-client";
import { SHELL_COPY } from "@core/copy/shell.copy";
import { CHURCH_LOGO_BUCKET } from "@core/data/settings.data";
import type { Result } from "@core/errors/app-error";
import type { ChurchBrand, ChurchSettings } from "@core/types/settings.types";
import { timeZoneOf, toChurchSettings } from "@helpers/settings.utils";

/** Reads the one settings row. Data is null when the row does not exist. */
export async function fetchChurchSettings(client: Client): Promise<Result<ChurchSettings | null>> {
  const result = await runQuery({ client, document: ChurchSettingsDocument, variables: {} });
  if (!result.ok) {
    logger.error("Could not load the church settings", {
      code: result.error.code,
      detail: result.error.technicalDetail,
    });
    return result;
  }
  const node = result.data.settingsCollection.edges.at(0)?.node;
  return { ok: true, data: node === undefined ? null : toChurchSettings(node) };
}

/** One read per request: the layout and the page share it, because requireStaff returns one client. */
export const loadChurchSettings = cache(fetchChurchSettings);

/** The configured time zone for every date on the page, Africa/Accra when it cannot be read. */
export async function loadChurchTimeZone(client: Client): Promise<string> {
  const result = await loadChurchSettings(client);
  return timeZoneOf(result.ok ? result.data : null);
}

/** The shell's name and logo. Falls back to the default name and the church mark. */
export async function loadChurchBrand(client: Client): Promise<ChurchBrand> {
  const result = await loadChurchSettings(client);
  const settings = result.ok ? result.data : null;
  if (settings === null) {
    return { churchName: SHELL_COPY.churchName, logoUrl: null };
  }
  const { supabaseUrl } = readPublicEnv(process.env);
  return {
    churchName: settings.churchName,
    logoUrl:
      settings.logoPath === null
        ? null
        : buildPublicObjectUrl(supabaseUrl, CHURCH_LOGO_BUCKET, settings.logoPath),
  };
}

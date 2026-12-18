import { randomUUID } from "node:crypto";
import { UpdateChurchSettingsDocument } from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { runMutation } from "@config/graphql-client";
import type { StorageClient } from "@config/storage-client";
import { CHURCH_LOGO_BUCKET } from "@core/data/settings.data";
import { createAppError, type Result } from "@core/errors/app-error";
import type { ChurchSettingsValues } from "@core/schemas/settings.schema";
import { buildLogoObjectPath } from "@helpers/settings.utils";

/** Uploads a new logo under a fresh name and returns its path in the bucket. */
export function uploadChurchLogo(storage: StorageClient, file: File): Promise<Result<string>> {
  const path = buildLogoObjectPath(file.type, randomUUID());
  return storage.upload({ bucket: CHURCH_LOGO_BUCKET, path }, file).then((result) => {
    if (!result.ok) {
      return result;
    }
    return { ok: true, data: path };
  });
}

/** SET-01: saves the church profile. The database checks the role and every rule again. */
export async function updateChurchSettings(
  client: Client,
  settings: ChurchSettingsValues,
): Promise<Result<undefined>> {
  const result = await runMutation({
    client,
    document: UpdateChurchSettingsDocument,
    variables: settings,
  });
  if (!result.ok) {
    return result;
  }
  if (result.data.updateChurchSettings === null) {
    return { ok: false, error: createAppError("server", "updateChurchSettings returned null") };
  }
  return { ok: true, data: undefined };
}

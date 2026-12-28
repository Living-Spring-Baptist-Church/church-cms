"use server";

import { revalidatePath } from "next/cache";

import { revalidatePublicPages } from "@config/revalidation-client";
import { hasRole, SUPER_ADMIN_ROLES } from "@core/auth/roles";
import { requireStaff } from "@core/auth/session";
import { ROUTES } from "@core/data/routes.data";
import { failAction, failInvalidInput } from "@core/errors/action-failure";
import { createAppError, type ActionResult } from "@core/errors/app-error";
import {
  saveChurchSettingsSchema,
  type SaveChurchSettingsInput,
} from "@core/schemas/settings.schema";
import {
  updateChurchSettings,
  uploadChurchLogo,
} from "@core/services/settings/settings-write.service";

const OPERATION = "Save church settings";

/** SET-01: uploads a new logo when one was chosen, then saves the profile. Super admin only. */
export async function saveChurchSettingsAction(
  input: SaveChurchSettingsInput,
): Promise<ActionResult> {
  const parsed = saveChurchSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return failInvalidInput(OPERATION);
  }
  const { client, storage, profile } = await requireStaff();
  if (!hasRole(profile.roles, SUPER_ADMIN_ROLES)) {
    return failAction(OPERATION, createAppError("forbidden", "Not a super admin"));
  }
  const { settings, logoFile } = parsed.data;
  let logoPath = settings.logoPath;
  if (logoFile !== null) {
    const upload = await uploadChurchLogo(storage, logoFile);
    if (!upload.ok) {
      return failAction(OPERATION, upload.error);
    }
    logoPath = upload.data;
  }
  const result = await updateChurchSettings(client, { ...settings, logoPath });
  if (!result.ok) {
    return failAction(OPERATION, result.error);
  }
  // The name, logo and time zone show on every page, so the whole shell refreshes.
  revalidatePath(ROUTES.home, "layout");
  await revalidatePublicPages([ROUTES.home]);
  return { ok: true, data: undefined };
}

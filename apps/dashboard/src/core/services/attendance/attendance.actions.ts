"use server";

import { RecordAttendanceCountsDocument } from "@lbc/db/dashboard";
import { revalidatePath } from "next/cache";

import { runMutation } from "@config/graphql-client";
import { ATTENDANCE_RECORD_ROLES, hasRole } from "@core/auth/roles";
import { requireStaff } from "@core/auth/session";
import { ROUTES } from "@core/data/routes.data";
import { failAction, failInvalidInput } from "@core/errors/action-failure";
import { createAppError, type ActionResult } from "@core/errors/app-error";
import { recordAttendanceCountsSchema } from "@core/schemas/attendance.schema";
import type {
  AttendanceCountRecord,
  RecordAttendanceCountsInput,
} from "@core/types/attendance.types";

const OPERATION = "Record attendance counts";

/** ATT-02 (LBC-32): saves or overwrites a service headcount through Postgres upsert. */
export async function recordAttendanceCountsAction(
  input: RecordAttendanceCountsInput,
): Promise<ActionResult<AttendanceCountRecord>> {
  const parsed = recordAttendanceCountsSchema.safeParse(input);
  if (!parsed.success) {
    return failInvalidInput(OPERATION);
  }
  const { client, profile } = await requireStaff();
  if (!hasRole(profile.roles, ATTENDANCE_RECORD_ROLES)) {
    return failAction(OPERATION, createAppError("forbidden", "Role cannot record attendance"));
  }
  const result = await runMutation({
    client,
    document: RecordAttendanceCountsDocument,
    variables: parsed.data,
  });
  if (!result.ok) {
    return failAction(OPERATION, result.error);
  }
  const saved = result.data.recordAttendanceCounts;
  if (saved === null) {
    return failAction(OPERATION, createAppError("server", "recordAttendanceCounts returned null"));
  }
  revalidatePath(ROUTES.attendance);
  revalidatePath(ROUTES.home);
  return {
    ok: true,
    data: {
      id: saved.id,
      serviceId: saved.serviceId,
      men: saved.men,
      women: saved.women,
      children: saved.children,
      visitors: saved.visitors,
      recordedBy: saved.recordedBy,
      recordedByName: saved.recordedByName ?? null,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    },
  };
}

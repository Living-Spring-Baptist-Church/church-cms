import { logger } from "@config/logger";
import { readRequestId } from "@core/auth/request-context";
import {
  createAppError,
  toErrorView,
  type ActionResult,
  type AppError,
} from "@core/errors/app-error";

export type ActionFailure = Extract<ActionResult, { ok: false }>;

/** Logs a failed server action with its request id and returns only what the screen may show. */
export async function failAction(operation: string, error: AppError): Promise<ActionFailure> {
  // Technical detail goes to the log only. Never put an email, a password or a token in it.
  logger.warn(`${operation} failed`, {
    code: error.code,
    detail: error.technicalDetail,
    requestId: await readRequestId(),
  });
  return { ok: false, error: toErrorView(error) };
}

export function failInvalidInput(operation: string): Promise<ActionFailure> {
  return failAction(operation, createAppError("validation", "Input failed schema validation"));
}

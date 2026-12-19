import { z } from "zod";

import { ATTENDANCE_COPY } from "@core/copy/attendance.copy";
import { MAX_HEADCOUNT, MIN_HEADCOUNT } from "@core/data/attendance.data";

const NON_NEGATIVE_INTEGER_PATTERN = /^\d+$/;

const headcountNumberSchema = z
  .number({ message: ATTENDANCE_COPY.validation.wholeNumber })
  .int(ATTENDANCE_COPY.validation.wholeNumber)
  .min(MIN_HEADCOUNT, ATTENDANCE_COPY.validation.wholeNumber)
  .max(MAX_HEADCOUNT, ATTENDANCE_COPY.validation.wholeNumber);

const headcountDraftFieldSchema = z
  .string()
  .trim()
  .regex(NON_NEGATIVE_INTEGER_PATTERN, ATTENDANCE_COPY.validation.wholeNumber)
  .transform((raw) => Number.parseInt(raw, 10))
  .pipe(headcountNumberSchema);

export const recordAttendanceCountsSchema = z.object({
  serviceId: z.uuid(ATTENDANCE_COPY.validation.serviceRequired),
  men: headcountNumberSchema,
  women: headcountNumberSchema,
  children: headcountNumberSchema,
  visitors: headcountNumberSchema,
});

export const headcountFormSchema = z.object({
  men: headcountDraftFieldSchema,
  women: headcountDraftFieldSchema,
  children: headcountDraftFieldSchema,
  visitors: headcountDraftFieldSchema,
});

export type HeadcountFormInput = z.input<typeof headcountFormSchema>;
export type HeadcountFormValues = z.output<typeof headcountFormSchema>;

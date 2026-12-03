import { z } from "zod";

import { AUTH_COPY } from "@core/copy/auth.copy";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, TOTP_CODE_LENGTH } from "@core/data/auth.data";

const MAX_EMAIL_LENGTH = 254;
const WHITESPACE_PATTERN = /\s/g;
const TOTP_CODE_PATTERN = new RegExp(`^\\d{${String(TOTP_CODE_LENGTH)}}$`);

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .max(MAX_EMAIL_LENGTH, { error: AUTH_COPY.login.emailInvalid })
    .pipe(z.email({ error: AUTH_COPY.login.emailInvalid })),
  password: z
    .string()
    .min(1, { error: AUTH_COPY.login.passwordRequired })
    .max(MAX_PASSWORD_LENGTH, { error: AUTH_COPY.login.passwordRequired }),
});

/** Authenticator apps show "123 456"; spaces are accepted and removed. */
const codeSchema = z
  .string()
  .transform((enteredCode) => enteredCode.replace(WHITESPACE_PATTERN, ""))
  .pipe(z.string().regex(TOTP_CODE_PATTERN, { error: AUTH_COPY.verify.codeInvalid }));

export const totpCodeSchema = z.object({ code: codeSchema });

export const enrolmentCodeSchema = z.object({
  factorId: z.string().min(1),
  code: codeSchema,
});

const LOWERCASE_PATTERN = /[a-z]/;
const UPPERCASE_PATTERN = /[A-Z]/;
const DIGIT_PATTERN = /\d/;

/** Mirrors the auth password policy, so a weak password never spends the single use invite link. */
const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, { error: AUTH_COPY.acceptInvite.passwordTooShort })
  .max(MAX_PASSWORD_LENGTH, { error: AUTH_COPY.acceptInvite.passwordTooLong })
  .regex(LOWERCASE_PATTERN, { error: AUTH_COPY.acceptInvite.passwordNeedsLowercase })
  .regex(UPPERCASE_PATTERN, { error: AUTH_COPY.acceptInvite.passwordNeedsUppercase })
  .regex(DIGIT_PATTERN, { error: AUTH_COPY.acceptInvite.passwordNeedsDigit });

export const acceptInviteSchema = z
  .object({
    tokenHash: z.string().trim().min(1),
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((input) => input.password === input.confirmPassword, {
    path: ["confirmPassword"],
    error: AUTH_COPY.acceptInvite.passwordsDoNotMatch,
  });

export type LoginInput = z.input<typeof loginSchema>;
export type TotpCodeInput = z.input<typeof totpCodeSchema>;
export type EnrolmentCodeInput = z.input<typeof enrolmentCodeSchema>;
export type AcceptInviteInput = z.input<typeof acceptInviteSchema>;

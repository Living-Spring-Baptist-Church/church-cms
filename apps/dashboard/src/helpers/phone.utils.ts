// Mirrors private.normalise_phone() for early feedback only; the database is authoritative.
const PHONE_SEPARATORS = /[\s().-]/g;
const GHANA_PHONE_PATTERN = /^((\+|00)?2330?|0)[1-9][0-9]{8}$/;
const GHANA_COUNTRY_PREFIX = "+233";
const NATIONAL_NUMBER_LENGTH = 9;

/**
 * A Ghana phone number in its one stored form, +233 and the 9 digit national number, from local
 * (024 123 4567) or international (+233 24 123 4567, 00233...) input. Null when it is not a Ghana number.
 */
export function normaliseGhanaPhone(typedPhone: string): string | null {
  const digits = typedPhone.replace(PHONE_SEPARATORS, "");
  if (!GHANA_PHONE_PATTERN.test(digits)) {
    return null;
  }
  return `${GHANA_COUNTRY_PREFIX}${digits.slice(-NATIONAL_NUMBER_LENGTH)}`;
}

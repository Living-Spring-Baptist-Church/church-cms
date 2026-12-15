/**
 * The value a SelectField shows for a React Hook Form field. RHF leaves a field with no default
 * undefined (or null) until something is chosen, whatever its declared type says; a select shows
 * that as its placeholder.
 */
export function toSelectValue(fieldValue: string | null | undefined): string {
  return fieldValue ?? "";
}

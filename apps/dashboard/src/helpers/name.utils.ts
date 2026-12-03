const NAME_SEPARATOR = /\s+/;
const MAX_INITIALS = 2;

function nameParts(fullName: string): readonly string[] {
  return fullName.trim().split(NAME_SEPARATOR).filter(Boolean);
}

/** The first word of a name, for a friendly greeting. Empty for a blank name. */
export function firstNameOf(fullName: string): string {
  return nameParts(fullName)[0] ?? "";
}

/** Up to two capital initials from the first and last words, for an avatar. Empty for a blank name. */
export function initialsOf(fullName: string): string {
  const parts = nameParts(fullName);
  const chosenParts = parts.length > 1 ? [parts[0] ?? "", parts.at(-1) ?? ""] : parts;
  return chosenParts
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, MAX_INITIALS)
    .toUpperCase();
}

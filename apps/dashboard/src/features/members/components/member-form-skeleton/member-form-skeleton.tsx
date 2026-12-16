import { Skeleton } from "@lbc/ui";

const SKELETON_SECTION_KEYS = ["person", "contact", "church"] as const;
const SKELETON_FIELD_KEYS = ["first", "second", "third", "fourth"] as const;

/** Mirrors the member form: heading, three groups of fields in two columns, consent and the buttons. */
export function MemberFormSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      {SKELETON_SECTION_KEYS.map((sectionKey) => (
        <div
          key={sectionKey}
          className="flex flex-col gap-4 rounded-lg border border-border p-4 sm:p-6"
        >
          <Skeleton className="h-6 w-40" />
          <div className="grid gap-4 sm:grid-cols-2">
            {SKELETON_FIELD_KEYS.map((fieldKey) => (
              <Skeleton key={fieldKey} className="h-11 w-full" />
            ))}
          </div>
        </div>
      ))}
      <Skeleton className="h-11 w-full max-w-md" />
      <Skeleton className="h-11 w-36" />
    </div>
  );
}

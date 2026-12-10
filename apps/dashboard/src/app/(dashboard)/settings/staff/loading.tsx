import { Card, CardContent, CardHeader, Skeleton } from "@lbc/ui";

import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";

const SKELETON_CARD_KEYS = ["first", "second"] as const;

/** Mirrors the staff page: heading, the invite card, then staff cards. */
export default function StaffSettingsLoading() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-1/2" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
      <ul className="grid gap-6 lg:grid-cols-2">
        {SKELETON_CARD_KEYS.map((cardKey) => (
          <li key={cardKey}>
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}

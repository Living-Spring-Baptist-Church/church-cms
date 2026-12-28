import { Skeleton } from "@lbc/ui";

/** Skeleton mirroring the public home page layout while loading. */
export function HomeSkeleton() {
  return (
    <main id="main-content" className="flex flex-col gap-12 pb-16">
      <div className="border-b border-border bg-card px-4 py-12 md:py-16">
        <div className="mx-auto flex max-w-5xl flex-col gap-6">
          <Skeleton className="h-10 w-3/4 max-w-xl" />
          <Skeleton className="h-5 w-2/3 max-w-md" />
          <Skeleton className="h-36 w-full max-w-3xl rounded-xl" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      </div>
    </main>
  );
}

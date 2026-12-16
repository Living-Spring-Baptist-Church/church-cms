import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { MemberProfileSkeleton } from "@features/members/components";

export default function MemberProfileLoading() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <MemberProfileSkeleton />
    </main>
  );
}

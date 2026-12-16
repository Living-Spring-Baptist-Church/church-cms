import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { MemberFormSkeleton } from "@features/members/components";

export default function NewMemberLoading() {
  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <MemberFormSkeleton />
    </main>
  );
}

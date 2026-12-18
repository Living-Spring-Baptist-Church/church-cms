import { Card, CardContent, CardHeader, CardTitle, EmptyState } from "@lbc/ui";

type MemberPlaceholderTabProps = {
  id: string;
  title: string;
  /** What is missing and when it comes. */
  message: string;
};

/** A tab whose data arrives with a later module, such as Giving. */
export function MemberPlaceholderTab({ id, title, message }: MemberPlaceholderTabProps) {
  const headingId = `member-${id}-heading`;
  return (
    <Card>
      <section aria-labelledby={headingId} className="flex flex-col gap-6">
        <CardHeader>
          <CardTitle as="h2" id={headingId}>
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState variant="compact" message={message} />
        </CardContent>
      </section>
    </Card>
  );
}

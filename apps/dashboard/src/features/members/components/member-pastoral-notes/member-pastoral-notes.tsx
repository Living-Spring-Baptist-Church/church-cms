import { Card, CardContent, CardHeader, CardTitle, EmptyState } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import type {
  CursorPage,
  MemberPastoralNote,
  MemberProfileTabActions,
} from "@core/types/member-profile.types";
import { MemberCursorPager } from "@features/members/components/member-cursor-pager/member-cursor-pager";
import { PastoralNoteButton } from "@features/members/components/pastoral-note-button/pastoral-note-button";
import { formatShortDateTime } from "@helpers/date.utils";

type MemberPastoralNotesProps = {
  memberId: string;
  fullName: string;
  notesPage: CursorPage<MemberPastoralNote>;
  newestHref: string | null;
  olderHref: string | null;
  /** The pastor; the database refuses everyone else. */
  canAdd: boolean;
  addPastoralNote: MemberProfileTabActions["addPastoralNote"];
  /** The church time zone for the note bylines. */
  timeZone: string;
};

/** LBC-63 Pastoral notes: the pastor's private notes, newest first, and Add note. */
export function MemberPastoralNotes({
  memberId,
  fullName,
  notesPage,
  newestHref,
  olderHref,
  canAdd,
  addPastoralNote,
  timeZone,
}: MemberPastoralNotesProps) {
  const copy = MEMBER_PROFILE_COPY.pastoral;
  return (
    <Card>
      <section aria-labelledby="member-pastoral-heading" className="flex flex-col gap-6">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle as="h2" id="member-pastoral-heading">
            {copy.heading}
          </CardTitle>
          {canAdd ? (
            <PastoralNoteButton
              memberId={memberId}
              fullName={fullName}
              addPastoralNote={addPastoralNote}
            />
          ) : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {notesPage.entries.length === 0 ? (
            <EmptyState variant="compact" message={copy.empty} />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {notesPage.entries.map((note) => (
                <li key={note.id} className="flex flex-col gap-2 py-3">
                  <p className="text-sm break-words whitespace-pre-wrap">{note.body}</p>
                  <p className="text-sm text-muted-foreground">
                    {copy.byline(
                      note.authorName ?? copy.unknownAuthor,
                      formatShortDateTime(note.createdAt, timeZone),
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <MemberCursorPager
            sectionName={copy.heading}
            newestHref={newestHref}
            olderHref={olderHref}
          />
        </CardContent>
      </section>
    </Card>
  );
}

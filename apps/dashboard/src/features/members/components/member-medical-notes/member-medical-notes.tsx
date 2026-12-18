import { Card, CardContent, CardHeader, CardTitle, EmptyState } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import type {
  MemberMedicalNotes as MedicalNotes,
  MemberProfileTabActions,
} from "@core/types/member-profile.types";
import { MedicalNotesButton } from "@features/members/components/medical-notes-button/medical-notes-button";
import { MemberDetailList } from "@features/members/components/member-detail-list/member-detail-list";
import { MemberFieldValue } from "@features/members/components/member-field-value/member-field-value";
import { formatShortDateTime } from "@helpers/date.utils";

type MemberMedicalNotesProps = {
  memberId: string;
  fullName: string;
  /** Null when nothing is recorded yet. */
  notes: MedicalNotes | null;
  canEdit: boolean;
  saveMedicalNotes: MemberProfileTabActions["saveMedicalNotes"];
  /** The church time zone for the last updated timestamp. */
  timeZone: string;
};

/** LBC-63 Medical: allergies and medical notes, for the super admin and the child's ministry head only. */
export function MemberMedicalNotes({
  memberId,
  fullName,
  notes,
  canEdit,
  saveMedicalNotes,
  timeZone,
}: MemberMedicalNotesProps) {
  const copy = MEMBER_PROFILE_COPY;
  const hasNotes = notes !== null && (notes.allergies !== null || notes.medicalNotes !== null);
  return (
    <Card>
      <section aria-labelledby="member-medical-heading" className="flex flex-col gap-6">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle as="h2" id="member-medical-heading">
            {copy.medical.heading}
          </CardTitle>
          {canEdit ? (
            <MedicalNotesButton
              memberId={memberId}
              fullName={fullName}
              initialValues={{
                allergies: notes?.allergies ?? "",
                medicalNotes: notes?.medicalNotes ?? "",
              }}
              saveMedicalNotes={saveMedicalNotes}
            />
          ) : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {hasNotes ? (
            <>
              <MemberDetailList
                details={[
                  {
                    id: "allergies",
                    label: copy.fields.allergies,
                    content: (
                      <MemberFieldValue value={notes.allergies} className="whitespace-pre-wrap" />
                    ),
                  },
                  {
                    id: "medicalNotes",
                    label: copy.fields.medicalNotes,
                    content: (
                      <MemberFieldValue
                        value={notes.medicalNotes}
                        className="whitespace-pre-wrap"
                      />
                    ),
                  },
                ]}
              />
              <p className="text-sm text-muted-foreground">
                {copy.medical.updatedAt(formatShortDateTime(notes.updatedAt, timeZone))}
              </p>
            </>
          ) : (
            <EmptyState variant="compact" message={copy.medical.empty} />
          )}
        </CardContent>
      </section>
    </Card>
  );
}

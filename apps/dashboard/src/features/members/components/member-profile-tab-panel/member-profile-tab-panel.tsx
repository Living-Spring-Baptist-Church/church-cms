import type { ReactNode } from "react";

import { Alert, ErrorState } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import type { MemberProfileTabId } from "@core/data/member-profile.data";
import type {
  MemberProfileExtras,
  MemberProfilePermissions,
  MemberProfileTabActions,
  MemberProfileTabContent,
} from "@core/types/member-profile.types";
import type { MemberProfile } from "@core/types/members.types";
import type { SaveFollowUpAction } from "@core/types/visitors.types";
import { MemberActivityList } from "@features/members/components/member-activity-list/member-activity-list";
import { MemberAttendanceList } from "@features/members/components/member-attendance-list/member-attendance-list";
import { MemberMedicalNotes } from "@features/members/components/member-medical-notes/member-medical-notes";
import { MemberOverviewTab } from "@features/members/components/member-overview-tab/member-overview-tab";
import { MemberPastoralNotes } from "@features/members/components/member-pastoral-notes/member-pastoral-notes";
import { MemberPlaceholderTab } from "@features/members/components/member-placeholder-tab/member-placeholder-tab";
import { MemberSectionsTab } from "@features/members/components/member-sections-tab/member-sections-tab";
import { StaffAccountCard } from "@features/settings/components";
import { VisitorFollowUps } from "@features/visitors/components";
import {
  describeChurchSections,
  describeContactSections,
} from "@helpers/member-profile-sections.utils";
import { buildMemberProfileTabHref } from "@helpers/member-profile-tabs.utils";

export type MemberProfileTabPanelProps = {
  profile: MemberProfile;
  /** Null when the extra details failed to load: the tabs then flag it and show what they have. */
  extras: MemberProfileExtras | null;
  content: MemberProfileTabContent;
  /** The cursor of the page shown on a paginated tab, or null for the newest page. */
  after: string | null;
  permissions: MemberProfilePermissions;
  actions: MemberProfileTabActions & { readonly saveFollowUp: SaveFollowUpAction };
  /** The church time zone for every timestamp shown in the tabs. */
  timeZone: string;
};

function TabError({ memberId, tab }: { memberId: string; tab: MemberProfileTabId }) {
  const copy = MEMBER_PROFILE_COPY.tabError;
  return (
    <ErrorState
      titleAs="h2"
      title={copy.title}
      message={copy.message}
      retryLabel={copy.retry}
      retryHref={buildMemberProfileTabHref(memberId, tab)}
    />
  );
}

type PageLinkOptions = {
  readonly memberId: string;
  readonly tab: MemberProfileTabId;
  readonly after: string | null;
  readonly nextCursor: string | null;
};

function pageLinks({ memberId, tab, after, nextCursor }: PageLinkOptions) {
  return {
    newestHref: after === null ? null : buildMemberProfileTabHref(memberId, tab),
    olderHref: nextCursor === null ? null : buildMemberProfileTabHref(memberId, tab, nextCursor),
  };
}

function renderRestrictedTab(props: MemberProfileTabPanelProps): ReactNode {
  const { profile, content, after, permissions, actions, timeZone } = props;
  const errorState = <TabError memberId={profile.id} tab={content.tab} />;
  if (content.tab === "medical") {
    return content.medicalNotes.ok ? (
      <MemberMedicalNotes
        memberId={profile.id}
        fullName={profile.fullName}
        notes={content.medicalNotes.data}
        canEdit={permissions.canWriteMedicalNotes}
        saveMedicalNotes={actions.saveMedicalNotes}
        timeZone={timeZone}
      />
    ) : (
      errorState
    );
  }
  if (content.tab === "pastoral") {
    return content.pastoralNotes.ok ? (
      <MemberPastoralNotes
        memberId={profile.id}
        fullName={profile.fullName}
        notesPage={content.pastoralNotes.data}
        canAdd={permissions.canAddPastoralNotes}
        addPastoralNote={actions.addPastoralNote}
        timeZone={timeZone}
        {...pageLinks({
          memberId: profile.id,
          tab: "pastoral",
          after,
          nextCursor: content.pastoralNotes.data.nextCursor,
        })}
      />
    ) : (
      errorState
    );
  }
  if (content.tab === "activity") {
    return content.activity.ok ? (
      <MemberActivityList
        activityPage={content.activity.data}
        timeZone={timeZone}
        {...pageLinks({
          memberId: profile.id,
          tab: "activity",
          after,
          nextCursor: content.activity.data.nextCursor,
        })}
      />
    ) : (
      errorState
    );
  }
  return null;
}

function renderChurchTab(
  props: MemberProfileTabPanelProps,
  content: Extract<MemberProfileTabContent, { tab: "church" }>,
) {
  const { profile, extras, actions } = props;
  const followUps = content.followUps;
  return (
    <MemberSectionsTab sections={describeChurchSections(profile, extras)}>
      {followUps === null ? null : (
        <VisitorFollowUps
          memberId={profile.id}
          visitorName={profile.fullName}
          followUps={followUps.followUps}
          canAdd={profile.status === "visitor" && !profile.isArchived}
          assignees={followUps.assignees}
          saveFollowUp={actions.saveFollowUp}
        />
      )}
    </MemberSectionsTab>
  );
}

function renderTab(props: MemberProfileTabPanelProps): ReactNode {
  const { profile, extras, content, permissions, actions, timeZone } = props;
  const copy = MEMBER_PROFILE_COPY;
  switch (content.tab) {
    case "overview":
      return (
        <MemberOverviewTab
          profile={profile}
          extras={extras}
          photoUrl={content.photoUrl}
          canEdit={permissions.canWriteDetails && !profile.isArchived}
          actions={actions}
          timeZone={timeZone}
        />
      );
    case "contact":
      return <MemberSectionsTab sections={describeContactSections(profile, extras)} />;
    case "church":
      return renderChurchTab(props, content);
    case "attendance":
      return <MemberAttendanceList attendance={profile.recentAttendance} timeZone={timeZone} />;
    case "giving":
      return (
        <MemberPlaceholderTab
          id="giving"
          title={copy.giving.heading}
          message={copy.giving.comingSoon}
        />
      );
    case "account":
      return content.staffAccount === null ? null : (
        <StaffAccountCard title={copy.account.heading} staffMember={content.staffAccount} />
      );
    default:
      return renderRestrictedTab(props);
  }
}

const TABS_WITH_EXTRAS: readonly MemberProfileTabId[] = ["overview", "contact", "church"];

/** LBC-63: the content of the open profile tab. Each tab shows its own loading, empty and error states. */
export function MemberProfileTabPanel(props: MemberProfileTabPanelProps) {
  const isMissingExtras = props.extras === null && TABS_WITH_EXTRAS.includes(props.content.tab);
  return (
    <div className="flex flex-col gap-6">
      {isMissingExtras ? <Alert variant="warning">{MEMBER_PROFILE_COPY.extrasError}</Alert> : null}
      {renderTab(props)}
    </div>
  );
}

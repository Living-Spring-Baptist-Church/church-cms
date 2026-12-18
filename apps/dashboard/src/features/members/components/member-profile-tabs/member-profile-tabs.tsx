"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";

import { Tabs, type TabItem } from "@lbc/ui";

import { MEMBER_PROFILE_COPY } from "@core/copy/member-profile.copy";
import { MEMBER_PROFILE_TAB_IDS, type MemberProfileTabId } from "@core/data/member-profile.data";
import { MemberTabPanelSkeleton } from "@features/members/components/member-tab-panel-skeleton/member-tab-panel-skeleton";
import { buildMemberProfileTabHref } from "@helpers/member-profile-tabs.utils";

type MemberProfileTabsProps = {
  memberId: string;
  /** Only the tabs the signed-in roles may use. */
  tabs: readonly TabItem[];
  selectedTab: MemberProfileTabId;
  /** The open tab's content, rendered on the server. */
  children: ReactNode;
};

function isMemberProfileTabId(candidate: string): candidate is MemberProfileTabId {
  return MEMBER_PROFILE_TAB_IDS.some((tabId) => tabId === candidate);
}

/** LBC-63: the profile tabs. The open tab lives in ?tab=, so it survives a refresh and can be shared. */
export function MemberProfileTabs({
  memberId,
  tabs,
  selectedTab,
  children,
}: MemberProfileTabsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function openTab(tabId: string) {
    if (!isMemberProfileTabId(tabId)) {
      return;
    }
    startTransition(() => {
      router.push(buildMemberProfileTabHref(memberId, tabId), { scroll: false });
    });
  }

  return (
    <Tabs
      tabs={tabs}
      selectedTabId={selectedTab}
      onSelectTab={openTab}
      label={MEMBER_PROFILE_COPY.tabsLabel}
      isPending={isPending}
    >
      {isPending ? <MemberTabPanelSkeleton /> : children}
    </Tabs>
  );
}

"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "#helpers/cn.utils";

export type TabItem = {
  readonly id: string;
  readonly label: string;
};

export type TabsProps = {
  tabs: readonly TabItem[];
  selectedTabId: string;
  /** Called when a tab is activated by click, Enter or Space. Arrow keys only move focus. */
  onSelectTab: (tabId: string) => void;
  /** Accessible name of the tab list, from the caller's copy file. */
  label: string;
  /** True while the selected tab's content is still loading: the panel is marked busy. */
  isPending?: boolean;
  /** The content of the selected tab. Only that panel is rendered. */
  children: ReactNode;
  className?: string;
};

const FOCUS_KEYS: Readonly<Record<string, (index: number, count: number) => number>> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_index, count) => count - 1,
};

const TAB_CLASS_NAME = cn(
  "-mb-px flex min-h-11 shrink-0 items-center border-b-2 border-transparent px-4 text-sm font-medium whitespace-nowrap text-muted-foreground",
  "hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
  "aria-selected:border-primary aria-selected:text-foreground",
);

/**
 * WAI-ARIA tabs with manual activation: arrow keys, Home and End move focus along the list, Enter or
 * Space opens the focused tab. Manual activation suits tabs whose content loads from the server.
 * The list scrolls sideways on narrow screens.
 */
export function Tabs({
  tabs,
  selectedTabId,
  onSelectTab,
  label,
  isPending = false,
  children,
  className,
}: TabsProps) {
  const idPrefix = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabIdOf = (tabId: string) => `${idPrefix}-tab-${tabId}`;
  const panelId = `${idPrefix}-panel`;

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>) {
    const nextIndexOf = FOCUS_KEYS[event.key];
    if (nextIndexOf === undefined) {
      return;
    }
    const focusedIndex = tabRefs.current.findIndex((tab) => tab === document.activeElement);
    if (focusedIndex === -1) {
      return;
    }
    event.preventDefault();
    tabRefs.current[nextIndexOf(focusedIndex, tabs.length)]?.focus();
  }

  return (
    <div data-slot="tabs" className={cn("flex flex-col gap-6", className)}>
      <div
        role="tablist"
        aria-label={label}
        aria-orientation="horizontal"
        className="flex overflow-x-auto border-b border-border"
      >
        {tabs.map((tab, index) => {
          const isSelected = tab.id === selectedTabId;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={tabIdOf(tab.id)}
              aria-selected={isSelected}
              aria-controls={isSelected ? panelId : undefined}
              tabIndex={isSelected ? 0 : -1}
              onKeyDown={moveFocus}
              onClick={() => {
                if (!isSelected) {
                  onSelectTab(tab.id);
                }
              }}
              className={TAB_CLASS_NAME}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={panelId}
        aria-labelledby={tabIdOf(selectedTabId)}
        aria-busy={isPending}
      >
        {children}
      </div>
    </div>
  );
}

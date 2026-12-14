import type { MemberStatus } from "@lbc/db/dashboard";
import { SelectField, type SelectOption } from "@lbc/ui";

import { MEMBERS_COPY } from "@core/copy/members.copy";
import {
  ARCHIVED_PARAM_VALUE,
  MEMBER_LIST_PARAMS,
  MEMBER_STATUS_OPTIONS,
  MEMBER_STATUSES,
} from "@core/data/members.data";
import { toDepartmentOptions } from "@core/data/staff.data";
import type { MemberFilterOptions, MemberListFilters } from "@core/types/members.types";
import { withUnlistedChoice } from "@helpers/members.utils";

type MemberFilterFieldsProps = {
  filters: MemberListFilters;
  /** Null when the auxiliary and area choices could not load: those selects are then disabled with a note. */
  options: MemberFilterOptions | null;
  /** Only roles that may read archived records get the "Show archived records" box. */
  canSeeArchived: boolean;
  onChange: (change: Partial<MemberListFilters>) => void;
};

type SelectFilter = {
  readonly name: string;
  readonly label: string;
  readonly placeholder: string;
  readonly options: readonly SelectOption[];
  readonly selected: string | null;
  readonly isDisabled: boolean;
  readonly hint: string | undefined;
  readonly toChange: (selectedValue: string) => Partial<MemberListFilters>;
};

function toStatus(selectedValue: string): MemberStatus | null {
  return MEMBER_STATUSES.find((status) => status === selectedValue) ?? null;
}

function emptyToNull(selectedValue: string): string | null {
  return selectedValue === "" ? null : selectedValue;
}

function describeAreaHint(options: MemberFilterOptions | null): string | undefined {
  if (options === null) {
    return MEMBERS_COPY.filters.optionsUnavailable;
  }
  return options.hasMoreAreas ? MEMBERS_COPY.filters.moreAreas(options.areas.length) : undefined;
}

function buildSelectFilters(
  filters: MemberListFilters,
  options: MemberFilterOptions | null,
): readonly SelectFilter[] {
  const copy = MEMBERS_COPY.filters;
  const isUnavailable = options === null;
  return [
    {
      name: MEMBER_LIST_PARAMS.status,
      label: copy.status,
      placeholder: copy.allStatuses,
      options: MEMBER_STATUS_OPTIONS,
      selected: filters.status,
      isDisabled: false,
      hint: undefined,
      toChange: (selectedValue) => ({ status: toStatus(selectedValue) }),
    },
    {
      name: MEMBER_LIST_PARAMS.department,
      label: copy.auxiliary,
      placeholder: copy.allAuxiliaries,
      options: isUnavailable
        ? []
        : withUnlistedChoice(
            toDepartmentOptions(options.departments),
            filters.departmentId,
            copy.unlistedAuxiliary,
          ),
      selected: filters.departmentId,
      isDisabled: isUnavailable,
      hint: isUnavailable ? copy.optionsUnavailable : undefined,
      toChange: (selectedValue) => ({ departmentId: emptyToNull(selectedValue) }),
    },
    {
      name: MEMBER_LIST_PARAMS.area,
      label: copy.area,
      placeholder: copy.allAreas,
      options: isUnavailable
        ? []
        : withUnlistedChoice(
            options.areas.map((area) => ({ value: area.id, label: area.name })),
            filters.areaId,
            copy.unlistedArea,
          ),
      selected: filters.areaId,
      isDisabled: isUnavailable,
      hint: describeAreaHint(options),
      toChange: (selectedValue) => ({ areaId: emptyToNull(selectedValue) }),
    },
  ];
}

/** Status, auxiliary and area as plain labelled selects, then "Show archived records" for roles that may. */
export function MemberFilterFields({
  filters,
  options,
  canSeeArchived,
  onChange,
}: MemberFilterFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {buildSelectFilters(filters, options).map((selectFilter) => (
        <SelectField
          key={selectFilter.name}
          name={selectFilter.name}
          label={selectFilter.label}
          placeholder={selectFilter.placeholder}
          options={selectFilter.options}
          disabled={selectFilter.isDisabled}
          hint={selectFilter.hint}
          value={selectFilter.selected ?? ""}
          onChange={(event) => {
            onChange(selectFilter.toChange(event.target.value));
          }}
        />
      ))}
      {canSeeArchived ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end text-sm text-foreground">
          <input
            type="checkbox"
            name={MEMBER_LIST_PARAMS.archived}
            value={ARCHIVED_PARAM_VALUE}
            checked={filters.includeArchived}
            onChange={(event) => {
              onChange({ includeArchived: event.target.checked });
            }}
            className="size-5 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          />
          {MEMBERS_COPY.filters.showArchived}
        </label>
      ) : null}
    </div>
  );
}

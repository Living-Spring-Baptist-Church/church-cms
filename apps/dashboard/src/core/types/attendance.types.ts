import type { ServiceType } from "@lbc/db/dashboard";

export type HeadcountGroupKey = "men" | "women" | "children" | "visitors";

export type HeadcountValues = Readonly<Record<HeadcountGroupKey, number>>;

export type HeadcountDraftValues = Readonly<Record<HeadcountGroupKey, string>>;

export type AttendanceCountRecord = {
  readonly id: string;
  readonly serviceId: string;
  readonly men: number;
  readonly women: number;
  readonly children: number;
  readonly visitors: number;
  readonly recordedBy: string;
  readonly recordedByName: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type ServiceAttendanceSummary = {
  readonly id: string;
  readonly name: string;
  readonly type: ServiceType;
  readonly startsAt: string;
  readonly count: AttendanceCountRecord | null;
};

export type RecordAttendanceCountsInput = {
  readonly serviceId: string;
  readonly men: number;
  readonly women: number;
  readonly children: number;
  readonly visitors: number;
};

export type HeadcountGroupConfig = {
  readonly key: HeadcountGroupKey;
  readonly label: string;
  readonly decreaseLabel: string;
  readonly increaseLabel: string;
};

export type RecentServicesColumnConfig = {
  readonly id: string;
  readonly label: string;
  readonly align?: "right";
  readonly requiresRecordPermission?: boolean;
};

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState, useTransition, type RefObject, type SubmitEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  SelectField,
  showToast,
} from "@lbc/ui";

import { ATTENDANCE_COPY } from "@core/copy/attendance.copy";
import { HEADCOUNT_GROUPS } from "@core/data/attendance.data";
import type { ActionResult } from "@core/errors/app-error";
import {
  headcountFormSchema,
  type HeadcountFormInput,
  type HeadcountFormValues,
} from "@core/schemas/attendance.schema";
import type {
  AttendanceCountRecord,
  RecordAttendanceCountsInput,
  ServiceAttendanceSummary,
} from "@core/types/attendance.types";
import { HeadcountStepperRow } from "@features/attendance/components/headcount-stepper-row/headcount-stepper-row";
import {
  calculateDraftHeadcountTotal,
  calculateHeadcountTotal,
  formatServiceOptionLabel,
  isWithinUsherEditWindow,
  stepDraftCount,
  toHeadcountDraftValues,
} from "@helpers/attendance.utils";
import { formatServiceDateTime, formatShortDateTime } from "@helpers/date.utils";
import { formatCount } from "@helpers/overview.utils";

type RecordCountsFn = (
  input: RecordAttendanceCountsInput,
) => Promise<ActionResult<AttendanceCountRecord>>;

type HeadcountRecorderProps = {
  readonly services: readonly ServiceAttendanceSummary[];
  readonly selectedService: ServiceAttendanceSummary;
  readonly todayIsoDate: string;
  readonly timeZone: string;
  readonly isOfficeStaff: boolean;
  readonly sectionRef?: RefObject<HTMLElement | null>;
  readonly onSelectService: (serviceId: string) => void;
  readonly onCountSaved: (saved: AttendanceCountRecord) => void;
  readonly recordCounts: RecordCountsFn;
};

type SaveFeedback = {
  readonly errorMessage: string | null;
  readonly savedMessage: string | null;
};

function RecordedMetadata({
  service,
  timeZone,
}: {
  readonly service: ServiceAttendanceSummary;
  readonly timeZone: string;
}) {
  if (service.count === null) {
    return <p className="text-sm text-muted-foreground">{ATTENDANCE_COPY.form.notRecordedYet}</p>;
  }
  const recorder = service.count.recordedByName ?? ATTENDANCE_COPY.form.unknownRecorder;
  const when = formatShortDateTime(service.count.updatedAt, timeZone);
  return (
    <p className="text-sm text-muted-foreground">
      {ATTENDANCE_COPY.form.recordedMeta(recorder, when)}
    </p>
  );
}

function RecorderHeader({
  services,
  selectedService,
  todayIsoDate,
  timeZone,
  isLocked,
  onSelectService,
}: {
  readonly services: readonly ServiceAttendanceSummary[];
  readonly selectedService: ServiceAttendanceSummary;
  readonly todayIsoDate: string;
  readonly timeZone: string;
  readonly isLocked: boolean;
  readonly onSelectService: (serviceId: string) => void;
}) {
  const serviceOptions = services.map((service) => ({
    value: service.id,
    label: formatServiceOptionLabel({ service, todayIsoDate, timeZone }),
  }));
  return (
    <CardHeader className="gap-3">
      <CardTitle as="h2" id="record-headcount-heading">
        {ATTENDANCE_COPY.form.heading}
      </CardTitle>
      <SelectField
        id="attendance-service-select"
        label={ATTENDANCE_COPY.form.serviceLabel}
        options={serviceOptions}
        value={selectedService.id}
        onChange={(event) => {
          onSelectService(event.target.value);
        }}
      />
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-foreground">
          {formatServiceDateTime(selectedService.startsAt, timeZone)}
        </p>
        <RecordedMetadata service={selectedService} timeZone={timeZone} />
      </div>
      {isLocked ? (
        <Alert variant="info" role="status">
          {ATTENDANCE_COPY.form.usherWindowLocked}
        </Alert>
      ) : null}
    </CardHeader>
  );
}

function RunningTotalBar({ total }: { readonly total: number }) {
  return (
    <div className="flex items-center justify-between rounded-md bg-secondary px-4 py-3">
      <span className="text-base font-medium text-secondary-foreground">
        {ATTENDANCE_COPY.form.runningTotalLabel}
      </span>
      <output aria-live="polite" className="text-2xl font-semibold text-primary tabular-nums">
        {formatCount(total)}
      </output>
    </div>
  );
}

function SaveStatusAlerts({ feedback }: { readonly feedback: SaveFeedback }) {
  return (
    <div aria-live="polite">
      {feedback.errorMessage === null ? null : (
        <Alert variant="destructive" role="alert">
          {feedback.errorMessage}
        </Alert>
      )}
      {feedback.savedMessage === null ? null : (
        <Alert variant="success" role="status">
          {feedback.savedMessage}
        </Alert>
      )}
    </div>
  );
}

function useSaveHeadcount(options: {
  readonly serviceId: string;
  readonly serviceName: string;
  readonly isLocked: boolean;
  readonly recordCounts: RecordCountsFn;
  readonly onCountSaved: (saved: AttendanceCountRecord) => void;
}) {
  const { serviceId, serviceName, isLocked, recordCounts, onCountSaved } = options;
  const [feedback, setFeedback] = useState<SaveFeedback>({
    errorMessage: null,
    savedMessage: null,
  });
  const [isPending, startTransition] = useTransition();
  const isSubmittingRef = useRef(false);

  function saveValues(values: HeadcountFormValues): void {
    if (isLocked || isSubmittingRef.current) {
      return;
    }
    isSubmittingRef.current = true;
    setFeedback({ errorMessage: null, savedMessage: null });
    startTransition(async () => {
      try {
        const result = await recordCounts({ serviceId, ...values });
        startTransition(() => {
          if (result.ok) {
            const totalText = formatCount(calculateHeadcountTotal(result.data));
            setFeedback({
              errorMessage: null,
              savedMessage: ATTENDANCE_COPY.form.savedBanner(totalText, serviceName),
            });
            showToast(ATTENDANCE_COPY.form.savedToast);
            onCountSaved(result.data);
            return;
          }
          setFeedback({ errorMessage: result.error.message, savedMessage: null });
        });
      } finally {
        isSubmittingRef.current = false;
      }
    });
  }

  return { feedback, isPending, saveValues };
}

function HeadcountGroupList({
  values,
  errors,
  disabled,
  onChange,
  onStep,
}: {
  readonly values: Partial<HeadcountFormInput>;
  readonly errors: Readonly<Record<string, { message?: string } | undefined>>;
  readonly disabled: boolean;
  readonly onChange: (key: keyof HeadcountFormInput, nextValue: string) => void;
  readonly onStep: (key: keyof HeadcountFormInput, delta: number) => void;
}) {
  return (
    <ul aria-label={ATTENDANCE_COPY.stepper.listLabel} className="flex flex-col">
      {HEADCOUNT_GROUPS.map((group) => (
        <HeadcountStepperRow
          key={group.key}
          group={group}
          value={values[group.key] ?? "0"}
          error={errors[group.key]?.message}
          disabled={disabled}
          onChange={(nextValue) => {
            onChange(group.key, nextValue);
          }}
          onStep={(delta) => {
            onStep(group.key, delta);
          }}
        />
      ))}
    </ul>
  );
}

function useHeadcountForm(selectedService: ServiceAttendanceSummary) {
  const { control, handleSubmit, setValue, getValues, formState } = useForm<
    HeadcountFormInput,
    unknown,
    HeadcountFormValues
  >({
    resolver: zodResolver(headcountFormSchema),
    defaultValues: toHeadcountDraftValues(selectedService.count),
  });
  const watched = useWatch({ control });
  const runningTotal = calculateDraftHeadcountTotal({
    men: watched.men ?? "0",
    women: watched.women ?? "0",
    children: watched.children ?? "0",
    visitors: watched.visitors ?? "0",
  });
  return { watched, errors: formState.errors, runningTotal, handleSubmit, setValue, getValues };
}

/** Mobile-first headcount form (ATT-02, ATT-03, LBC-32). Sync ref prevents duplicate double-taps. */
export function HeadcountRecorder(props: HeadcountRecorderProps) {
  const { services, selectedService, todayIsoDate, timeZone, isOfficeStaff, sectionRef } = props;
  const { onSelectService, onCountSaved, recordCounts } = props;
  const isLocked =
    !isOfficeStaff &&
    !isWithinUsherEditWindow({ startsAt: selectedService.startsAt, todayIsoDate, timeZone });
  const { feedback, isPending, saveValues } = useSaveHeadcount({
    serviceId: selectedService.id,
    serviceName: selectedService.name,
    isLocked,
    recordCounts,
    onCountSaved,
  });
  const form = useHeadcountForm(selectedService);
  const submitLabel =
    selectedService.count === null ? ATTENDANCE_COPY.form.save : ATTENDANCE_COPY.form.update;
  function handleFormSubmit(event: SubmitEvent<HTMLFormElement>): void {
    void form.handleSubmit(saveValues)(event);
  }
  return (
    <section ref={sectionRef} aria-labelledby="record-headcount-heading">
      <Card>
        <RecorderHeader
          services={services}
          selectedService={selectedService}
          todayIsoDate={todayIsoDate}
          timeZone={timeZone}
          isLocked={isLocked}
          onSelectService={onSelectService}
        />
        <CardContent>
          <form
            method="post"
            noValidate
            onSubmit={handleFormSubmit}
            className="flex flex-col gap-5"
          >
            <HeadcountGroupList
              values={form.watched}
              errors={form.errors}
              disabled={isLocked || isPending}
              onChange={(key, nextValue) => {
                form.setValue(key, nextValue, { shouldValidate: true, shouldDirty: true });
              }}
              onStep={(key, delta) => {
                form.setValue(key, stepDraftCount(form.getValues(key), delta), {
                  shouldValidate: true,
                  shouldDirty: true,
                });
              }}
            />
            <RunningTotalBar total={form.runningTotal} />
            <SaveStatusAlerts feedback={feedback} />
            <Button
              type="submit"
              size="lg"
              disabled={isLocked || isPending}
              aria-busy={isPending}
              className="w-full"
            >
              {isPending ? ATTENDANCE_COPY.form.saving : submitLabel}
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

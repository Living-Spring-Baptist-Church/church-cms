"use client";

import type { ChangeEvent } from "react";

import { Button, Icon, Input, Label } from "@lbc/ui";

import { HEADCOUNT_STEP, MAX_HEADCOUNT, MIN_HEADCOUNT } from "@core/data/attendance.data";
import type { HeadcountGroupConfig } from "@core/types/attendance.types";

type HeadcountStepperRowProps = {
  readonly group: HeadcountGroupConfig;
  readonly value: string;
  readonly error?: string | undefined;
  readonly disabled: boolean;
  readonly onChange: (nextValue: string) => void;
  readonly onStep: (delta: number) => void;
};

/** One mobile-friendly headcount row with >= 48px minus/plus steppers and a numeric input. */
export function HeadcountStepperRow({
  group,
  value,
  error,
  disabled,
  onChange,
  onStep,
}: HeadcountStepperRowProps) {
  const inputId = `headcount-${group.key}`;
  const errorId = `${inputId}-error`;
  const hasError = error !== undefined && error.length > 0;

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    onChange(event.target.value);
  }

  return (
    <li className="flex flex-col gap-1 border-b border-border py-3 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={inputId} className="text-base font-medium text-foreground">
          {group.label}
        </Label>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-12 shrink-0"
            aria-label={group.decreaseLabel}
            disabled={disabled}
            onClick={() => {
              onStep(-HEADCOUNT_STEP);
            }}
          >
            <Icon name="minus" className="size-5" />
          </Button>
          <Input
            id={inputId}
            // Prefixed so name="children" does not shadow HTMLFormElement.children when Radix opens Select.
            name={inputId}
            type="number"
            inputMode="numeric"
            min={MIN_HEADCOUNT}
            max={MAX_HEADCOUNT}
            step={HEADCOUNT_STEP}
            value={value}
            disabled={disabled}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
            onChange={handleInputChange}
            className="h-12 w-20 text-center text-lg font-semibold tabular-nums md:text-lg"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-12 shrink-0"
            aria-label={group.increaseLabel}
            disabled={disabled}
            onClick={() => {
              onStep(HEADCOUNT_STEP);
            }}
          >
            <Icon name="plus" className="size-5" />
          </Button>
        </div>
      </div>
      {hasError ? (
        <p id={errorId} role="alert" className="text-right text-sm text-destructive-text">
          {error}
        </p>
      ) : null}
    </li>
  );
}

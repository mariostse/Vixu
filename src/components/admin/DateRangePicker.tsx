"use client";

import { useCallback, useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatAdminRangeLabel,
  isValidCustomDateRange,
  utcTodayDateInput,
} from "@/lib/admin/date-range";
import {
  type AdminSelectedDays,
  useAdminDateRange,
} from "@/lib/admin/use-admin-date-range";
import { cn } from "@/lib/utils";

const PILLS: { label: string; value: AdminSelectedDays }[] = [
  { label: "7d", value: 7 },
  { label: "30d", value: 30 },
  { label: "90d", value: 90 },
];

export function DateRangePicker({ className }: { className?: string }) {
  const rangeMode = useAdminDateRange((s) => s.rangeMode);
  const selectedDays = useAdminDateRange((s) => s.selectedDays);
  const customFrom = useAdminDateRange((s) => s.customFrom);
  const customTo = useAdminDateRange((s) => s.customTo);
  const setDays = useAdminDateRange((s) => s.setDays);
  const setCustomRange = useAdminDateRange((s) => s.setCustomRange);

  const [draftFrom, setDraftFrom] = useState(customFrom);
  const [draftTo, setDraftTo] = useState(customTo);
  const [rangeError, setRangeError] = useState<string | null>(null);

  useEffect(() => {
    setDraftFrom(customFrom);
    setDraftTo(customTo);
    setRangeError(null);
  }, [customFrom, customTo]);

  const today = utcTodayDateInput();
  const activeLabel = formatAdminRangeLabel(customFrom, customTo);

  const applyCustomRange = useCallback(() => {
    if (!isValidCustomDateRange(draftFrom, draftTo)) {
      setRangeError("Choose a valid range (from date must be on or before to date).");
      return;
    }
    const ok = setCustomRange(draftFrom, draftTo);
    if (!ok) {
      setRangeError("Could not apply that date range.");
      return;
    }
    setRangeError(null);
  }, [draftFrom, draftTo, setCustomRange]);

  return (
    <div
      className={cn(
        "flex flex-col items-stretch gap-3 sm:items-end",
        className,
      )}
      role="group"
      aria-label="Date range"
    >
      <div className="flex flex-wrap items-center justify-end gap-2">
        {PILLS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setDays(p.value)}
            className={cn(
              buttonVariants({
                variant:
                  rangeMode === "preset" && selectedDays === p.value
                    ? "default"
                    : "outline",
                size: "sm",
              }),
              "rounded-full",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="border-border/80 bg-muted/30 flex flex-col gap-2 rounded-lg border p-3 sm:min-w-[min(100%,20rem)]">
        <p className="text-muted-foreground text-xs font-medium">Custom range (UTC)</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="admin-date-from" className="text-xs">
              From
            </Label>
            <Input
              id="admin-date-from"
              type="date"
              max={draftTo || today}
              value={draftFrom}
              onChange={(e) => {
                setDraftFrom(e.target.value);
                setRangeError(null);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="admin-date-to" className="text-xs">
              To
            </Label>
            <Input
              id="admin-date-to"
              type="date"
              min={draftFrom}
              max={today}
              value={draftTo}
              onChange={(e) => {
                setDraftTo(e.target.value);
                setRangeError(null);
              }}
            />
          </div>
        </div>
        {rangeError ? (
          <p className="text-destructive text-xs" role="alert">
            {rangeError}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
            onClick={applyCustomRange}
          >
            Apply range
          </button>
          <button
            type="button"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "text-muted-foreground",
            )}
            onClick={() => {
              const t = utcTodayDateInput();
              setDraftFrom(t);
              setDraftTo(t);
              setCustomRange(t, t);
              setRangeError(null);
            }}
          >
            Today
          </button>
        </div>
      </div>

      {activeLabel ? (
        <p className="text-muted-foreground text-right text-xs tabular-nums">
          Showing: <span className="text-foreground font-medium">{activeLabel}</span>
          {rangeMode === "custom" ? " (custom)" : null}
        </p>
      ) : null}
    </div>
  );
}

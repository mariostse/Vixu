import { create } from "zustand";
import {
  computePresetIsoRange,
  formatAdminRangeLabel,
  isoRangeFromDateInputs,
  utcTodayDateInput,
} from "@/lib/admin/date-range";

export type AdminSelectedDays = 7 | 30 | 90;
export type AdminRangeMode = "preset" | "custom";

type AdminDateRangeState = {
  rangeMode: AdminRangeMode;
  selectedDays: AdminSelectedDays;
  /** YYYY-MM-DD (UTC) shown in date inputs */
  customFrom: string;
  customTo: string;
  dateFrom: string;
  dateTo: string;
  setDays: (days: AdminSelectedDays) => void;
  /** Apply a custom inclusive UTC date range. Returns false if invalid. */
  setCustomRange: (fromInput: string, toInput: string) => boolean;
};

const initialDays: AdminSelectedDays = 30;
const initialBounds = computePresetIsoRange(initialDays);

export const useAdminDateRange = create<AdminDateRangeState>((set) => ({
  rangeMode: "preset",
  selectedDays: initialDays,
  customFrom: initialBounds.customFrom,
  customTo: initialBounds.customTo,
  dateFrom: initialBounds.dateFrom,
  dateTo: initialBounds.dateTo,
  setDays: (days) =>
    set(() => {
      const bounds = computePresetIsoRange(days);
      return {
        rangeMode: "preset",
        selectedDays: days,
        customFrom: bounds.customFrom,
        customTo: bounds.customTo,
        dateFrom: bounds.dateFrom,
        dateTo: bounds.dateTo,
      };
    }),
  setCustomRange: (fromInput, toInput) => {
    const range = isoRangeFromDateInputs(fromInput, toInput);
    if (!range) return false;
    set({
      rangeMode: "custom",
      customFrom: fromInput.trim(),
      customTo: toInput.trim(),
      dateFrom: range.dateFrom,
      dateTo: range.dateTo,
    });
    return true;
  },
}));

export function adminDateRangeQuery(dateFrom: string, dateTo: string): string {
  const params = new URLSearchParams({ dateFrom, dateTo });
  return `?${params.toString()}`;
}

/** Short label for chart subtitles, e.g. "30d" or "1 May – 19 May 2026". */
export function adminPeriodShortLabel(state: {
  rangeMode: AdminRangeMode;
  selectedDays: AdminSelectedDays;
  customFrom: string;
  customTo: string;
}): string {
  if (state.rangeMode === "preset") return `${state.selectedDays}d`;
  return formatAdminRangeLabel(state.customFrom, state.customTo) || "custom range";
}

/** Label for period-over-period comparison copy. */
export function adminPeriodComparisonLabel(state: {
  rangeMode: AdminRangeMode;
  selectedDays: AdminSelectedDays;
}): string {
  if (state.rangeMode === "preset") return `prior ${state.selectedDays}d`;
  return "previous period";
}

export { utcTodayDateInput };

import { create } from "zustand";

export type AdminSelectedDays = 7 | 30 | 90;

type AdminDateRangeState = {
  selectedDays: AdminSelectedDays;
  dateFrom: string;
  dateTo: string;
  setDays: (days: AdminSelectedDays) => void;
};

function computeIsoRange(days: AdminSelectedDays): { dateFrom: string; dateTo: string } {
  const dateTo = new Date();
  const dateFrom = new Date(dateTo);
  dateFrom.setUTCDate(dateFrom.getUTCDate() - days);
  return {
    dateFrom: dateFrom.toISOString(),
    dateTo: dateTo.toISOString(),
  };
}

const initialDays: AdminSelectedDays = 30;
const initialBounds = computeIsoRange(initialDays);

export const useAdminDateRange = create<AdminDateRangeState>((set) => ({
  selectedDays: initialDays,
  dateFrom: initialBounds.dateFrom,
  dateTo: initialBounds.dateTo,
  setDays: (days) =>
    set(() => {
      const { dateFrom, dateTo } = computeIsoRange(days);
      return { selectedDays: days, dateFrom, dateTo };
    }),
}));

export function adminDateRangeQuery(dateFrom: string, dateTo: string): string {
  const params = new URLSearchParams({ dateFrom, dateTo });
  return `?${params.toString()}`;
}

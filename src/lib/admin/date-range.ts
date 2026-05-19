/** UTC calendar helpers for admin analytics filters. */

export function utcDateInputFromIso(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function utcTodayDateInput(): string {
  return utcDateInputFromIso(new Date().toISOString());
}

/** Start of UTC calendar day (inclusive). */
export function utcDayStartIso(dateInput: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateInput.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt.toISOString();
}

/** End of UTC calendar day, capped at now when that day is today or in the future. */
export function utcDayEndIso(dateInput: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateInput.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const end = new Date(Date.UTC(y, mo - 1, d, 23, 59, 59, 999));
  if (
    end.getUTCFullYear() !== y ||
    end.getUTCMonth() !== mo - 1 ||
    end.getUTCDate() !== d
  ) {
    return null;
  }
  const now = new Date();
  return (end > now ? now : end).toISOString();
}

export function isValidCustomDateRange(fromInput: string, toInput: string): boolean {
  const start = utcDayStartIso(fromInput);
  const end = utcDayEndIso(toInput);
  if (!start || !end) return false;
  return new Date(start).getTime() <= new Date(end).getTime();
}

export function isoRangeFromDateInputs(
  fromInput: string,
  toInput: string,
): { dateFrom: string; dateTo: string } | null {
  if (!isValidCustomDateRange(fromInput, toInput)) return null;
  return {
    dateFrom: utcDayStartIso(fromInput)!,
    dateTo: utcDayEndIso(toInput)!,
  };
}

const shortDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatAdminRangeLabel(fromInput: string, toInput: string): string {
  if (!fromInput || !toInput) return "";
  if (fromInput === toInput) {
    return shortDate.format(new Date(`${fromInput}T12:00:00.000Z`));
  }
  const a = shortDate.format(new Date(`${fromInput}T12:00:00.000Z`));
  const b = shortDate.format(new Date(`${toInput}T12:00:00.000Z`));
  return `${a} – ${b}`;
}

export function computePresetIsoRange(days: number): {
  dateFrom: string;
  dateTo: string;
  customFrom: string;
  customTo: string;
} {
  const dateTo = new Date();
  const dateFrom = new Date(dateTo);
  dateFrom.setUTCDate(dateFrom.getUTCDate() - days);
  return {
    dateFrom: dateFrom.toISOString(),
    dateTo: dateTo.toISOString(),
    customFrom: utcDateInputFromIso(dateFrom.toISOString()),
    customTo: utcDateInputFromIso(dateTo.toISOString()),
  };
}

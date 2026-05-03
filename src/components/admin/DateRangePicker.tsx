"use client";

import { buttonVariants } from "@/components/ui/button";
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
  const selectedDays = useAdminDateRange((s) => s.selectedDays);
  const setDays = useAdminDateRange((s) => s.setDays);

  return (
    <div
      className={cn("flex flex-wrap items-center justify-end gap-2", className)}
      role="group"
      aria-label="Date range"
    >
      {PILLS.map((p) => (
        <button
          key={p.value}
          type="button"
          onClick={() => setDays(p.value)}
          className={cn(
            buttonVariants({
              variant: selectedDays === p.value ? "default" : "outline",
              size: "sm",
            }),
            "rounded-full",
          )}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

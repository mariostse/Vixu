"use client";

import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  "Scrape",
  "Extract",
  "Angles",
  "Generate",
  "Done",
] as const;

type Props = {
  currentIndex: number;
  failed?: boolean;
};

export function PipelineStepper({ currentIndex, failed = false }: Props) {
  return (
    <div
      className="border-b border-[color:var(--color-divider)] pb-6"
      role="navigation"
      aria-label="Pipeline progress"
    >
      <ol className="flex items-center justify-between gap-1 overflow-x-auto pb-1 md:gap-2">
        {STEPS.map((label, i) => {
          const done = i < currentIndex;
          const current = i === currentIndex && !failed;
          const failHere = failed && i === currentIndex;

          return (
            <li
              key={label}
              className="flex min-w-[72px] flex-1 flex-col items-center gap-2 md:min-w-0"
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors",
                  done &&
                    "border-primary bg-primary text-primary-foreground shadow-[var(--shadow-sm)]",
                  current &&
                    "border-primary bg-[color:var(--color-primary-highlight)] text-primary shadow-[0_0_0_3px_rgba(245,166,35,0.25)]",
                  !done &&
                    !current &&
                    !failHere &&
                    "border-[color:var(--color-border)] text-muted-foreground",
                  failHere &&
                    "border-[color:var(--color-error)] bg-[color:var(--color-error)]/15 text-[color:var(--color-error)]",
                )}
                style={{ transitionDuration: "var(--transition-interactive)" }}
              >
                {failHere ? (
                  <X className="size-4" aria-hidden />
                ) : done ? (
                  <Check className="size-4" aria-hidden />
                ) : (
                  <span>{i + 1}</span>
                )}
              </span>
              <span
                className={cn(
                  "max-w-[80px] text-center text-[10px] leading-tight font-medium sm:max-w-none sm:text-xs",
                  current && "text-primary",
                  done && "text-muted-foreground",
                  !done && !current && "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function computePipelineIndex(args: {
  status: string;
  hasProduct: boolean;
  angleCount: number;
  generationCount: number;
  assetCount: number;
}): { index: number; failed: boolean } {
  const { status, hasProduct, angleCount, generationCount, assetCount } =
    args;
  if (status === "failed") {
    return { index: 2, failed: true };
  }
  if (status === "completed") {
    return { index: 4, failed: false };
  }
  if (status === "generating" || generationCount > 0) {
    return { index: 3, failed: false };
  }
  if (angleCount > 0) {
    return { index: 2, failed: false };
  }
  if (hasProduct || status === "ready") {
    return { index: 1, failed: false };
  }
  if (assetCount > 0) {
    return { index: 4, failed: false };
  }
  return { index: 0, failed: false };
}

"use client";

import { cn } from "@/lib/utils";
import type { ImageQARecommendation } from "@/lib/media/types";

type Props = {
  score: number;
  recommendation: ImageQARecommendation;
};

export function ImageQAScoreBar({ score, recommendation }: Props) {
  const clamped = Math.max(0, Math.min(100, score));
  const barClass =
    clamped >= 75
      ? "bg-primary"
      : clamped >= 50
        ? "bg-amber-500/90 dark:bg-amber-400/90"
        : "bg-destructive";

  const label =
    recommendation === "use_as_is"
      ? "Good"
      : recommendation === "suggest_enhancement"
        ? "Could be better"
        : "Needs attention";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-xs font-medium">
          Image quality score
        </span>
        <span className="text-foreground text-sm font-semibold tabular-nums">
          {clamped}{" "}
          <span className="text-muted-foreground text-xs font-normal">
            · {label}
          </span>
        </span>
      </div>
      <div
        className="bg-muted h-2 w-full overflow-hidden rounded-full"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Image quality score ${clamped} out of 100`}
      >
        <div
          className={cn("h-full rounded-full transition-[width]", barClass)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ImageQAResult } from "@/lib/media/types";
import { PHOTOROOM_URLS } from "@/lib/photoroom/urls";
import { trackPhotoroom } from "@/lib/photoroom/analytics";
import { PasteBackInput } from "@/components/photoroom/PasteBackInput";

type Props = {
  qaResult: ImageQAResult;
  projectId: string;
  onImageUrlOverride: (url: string) => void | Promise<void>;
};

export function PhotoroomReferralPanel({
  qaResult,
  projectId,
  onImageUrlOverride,
}: Props) {
  const [showPasteBack, setShowPasteBack] = useState(false);
  const [optionalOpen, setOptionalOpen] = useState(false);
  const viewed = useRef(false);

  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    trackPhotoroom("photoroom_panel_viewed", {
      touchpoint: "extract-panel",
      qa_score: qaResult.score,
      project_id: projectId,
    });
  }, [projectId, qaResult.score]);

  const openReferral = (
    content: "extract-referral" | "extract-optional",
    url: string,
  ) => {
    trackPhotoroom("photoroom_referral_clicked", {
      touchpoint: "extract-panel",
      url,
      content,
    });
    setShowPasteBack(true);
  };

  const referralHref =
    qaResult.recommendation === "use_as_is"
      ? PHOTOROOM_URLS.extractOptional
      : PHOTOROOM_URLS.extractReferral;

  const primaryLabel =
    qaResult.recommendation === "require_enhancement"
      ? "Fix this image in Photoroom"
      : "Open in Photoroom";

  const softBody =
    "Better product photos lead to stronger creatives. You can optionally polish this shot in Photoroom (opens in a new tab).";

  if (qaResult.recommendation === "use_as_is") {
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setOptionalOpen((o) => !o)}
          className="text-muted-foreground hover:text-foreground text-left text-sm underline-offset-4 hover:underline"
        >
          Optional: polish this image in Photoroom{" "}
          <span aria-hidden>{optionalOpen ? "↑" : "↓"}</span>
        </button>
        {optionalOpen ? (
          <div className="border-border bg-muted/40 space-y-3 rounded-lg border p-4">
            <p className="text-muted-foreground text-sm leading-relaxed">
              {softBody}
            </p>
            <a
              href={PHOTOROOM_URLS.extractOptional}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
              aria-label="Open in Photoroom (opens in new tab)"
              onClick={() =>
                openReferral("extract-optional", PHOTOROOM_URLS.extractOptional)
              }
            >
              Open in Photoroom
            </a>
            {showPasteBack ? (
              <PasteBackInput
                projectId={projectId}
                onConfirm={(url) => void onImageUrlOverride(url)}
                onDismiss={() => {
                  setShowPasteBack(false);
                  setOptionalOpen(false);
                }}
              />
            ) : null}
          </div>
        ) : null}
      <Link
        href={`/projects/${projectId}`}
        className={cn(
          buttonVariants({ variant: "default", size: "sm" }),
          "inline-flex w-full sm:w-auto",
        )}
      >
        Continue to project
      </Link>
    </div>
    );
  }

  const isRequire = qaResult.recommendation === "require_enhancement";

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "space-y-3 rounded-lg border p-4",
          isRequire
            ? "border-destructive/40 bg-destructive/5"
            : "border-border bg-muted/30",
        )}
      >
        <h3 className="text-foreground text-sm font-semibold">
          {isRequire
            ? "This image may reduce your creative quality"
            : "Optional: improve this product image"}
        </h3>
        {!isRequire ? (
          <p className="text-muted-foreground text-sm leading-relaxed">
            {softBody}
          </p>
        ) : null}
        {qaResult.issues.length > 0 ? (
          <ul className="text-muted-foreground list-inside list-disc space-y-1.5 text-xs leading-relaxed">
            {qaResult.issues.map((issue) => (
              <li key={issue.id}>
                <span className="font-medium text-foreground">{issue.label}.</span>{" "}
                {issue.suggestion}
              </li>
            ))}
          </ul>
        ) : null}
        <a
          href={referralHref}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "default", size: "sm" }))}
          aria-label={`${primaryLabel} (opens in new tab)`}
          onClick={() => openReferral("extract-referral", referralHref)}
        >
          {primaryLabel}
        </a>
      </div>
      {showPasteBack ? (
        <PasteBackInput
          projectId={projectId}
          onConfirm={(url) => void onImageUrlOverride(url)}
          onDismiss={() => setShowPasteBack(false)}
        />
      ) : null}
      <Link
        href={`/projects/${projectId}`}
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "inline-flex w-full sm:w-auto",
        )}
      >
        Continue to project
      </Link>
    </div>
  );
}

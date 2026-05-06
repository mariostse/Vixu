"use client";

import { ArrowRight, Check, CircleAlert, Loader2 } from "lucide-react";
import { PHOTOROOM_URLS } from "@/lib/photoroom/urls";
import { trackPhotoroom } from "@/lib/photoroom/analytics";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type StudioWhatsNextDownloadStatus =
  | "awaiting_save"
  | "loading"
  | "done"
  | "error";

type Props = {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  downloadStatus: StudioWhatsNextDownloadStatus;
  downloadKind: "zip" | "image";
  /** When `downloadKind` is `image` and status is `awaiting_save`, runs the real file download. */
  onConfirmImageDownload?: () => void;
};

export function StudioWhatsNextStrip({
  projectId,
  open,
  onOpenChange,
  downloadStatus,
  downloadKind,
  onConfirmImageDownload,
}: Props) {
  const downloadLabel =
    downloadKind === "zip" ? "Download listing images" : "Download image";
  const statusText =
    downloadStatus === "awaiting_save"
      ? "—"
      : downloadStatus === "loading"
        ? downloadKind === "zip"
          ? "Preparing ZIP..."
          : "Preparing download..."
        : downloadStatus === "error"
          ? "Check download"
          : "(done)";

  const photoroomBlock = (
    <div className="border-border bg-muted/40 space-y-3 rounded-xl border p-3">
      <div className="flex min-w-0 items-center gap-2 font-medium text-foreground">
        <ArrowRight className="text-primary size-4 shrink-0" aria-hidden />
        <span className="min-w-0 leading-snug">
          Create studio product images
        </span>
      </div>
      <p className="text-muted-foreground text-xs leading-relaxed">
        Use Photoroom to remove backgrounds and polish product shots for cleaner
        ad and marketplace creatives.
      </p>
      <a
        href={PHOTOROOM_URLS.whatsNextPhotoroom}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonVariants({ size: "sm" }), "w-full sm:w-auto")}
        aria-label="Open Photoroom to create studio product images (opens in new tab)"
        onClick={() =>
          trackPhotoroom("photoroom_referral_clicked", {
            touchpoint: "whats-next-dialog",
            url: PHOTOROOM_URLS.whatsNextPhotoroom,
            project_id: projectId,
            content: "whats-next-checklist",
          })
        }
      >
        Open Photoroom
      </a>
    </div>
  );

  const downloadRow = (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2.5">
      <div className="flex min-w-0 items-center gap-2 font-medium text-foreground">
        {downloadStatus === "loading" ? (
          <Loader2
            className="text-primary size-4 shrink-0 animate-spin"
            aria-hidden
          />
        ) : downloadStatus === "error" ? (
          <CircleAlert
            className="text-destructive size-4 shrink-0"
            aria-hidden
          />
        ) : downloadStatus === "awaiting_save" ? (
          <span
            className="bg-muted-foreground/25 size-4 shrink-0 rounded-full"
            aria-hidden
          />
        ) : (
          <Check
            className="text-primary size-4 shrink-0"
            strokeWidth={2.5}
            aria-hidden
          />
        )}
        <span className="min-w-0 leading-snug">{downloadLabel}</span>
      </div>
      <span
        className="text-muted-foreground shrink-0 text-xs tabular-nums"
        aria-live="polite"
      >
        {statusText}
      </span>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="z-[100] bg-black/55 supports-backdrop-filter:backdrop-blur-sm"
        className="z-[101] gap-3 sm:max-w-md"
      >
        <DialogHeader className="gap-1 text-left">
          <DialogTitle className="text-base">What&apos;s next?</DialogTitle>
          <DialogDescription className="text-xs">
            {downloadKind === "image" && downloadStatus === "awaiting_save"
              ? "See the suggestion below, then save your image to your device."
              : "Suggested next steps after your download."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          {photoroomBlock}
          {downloadRow}
          {downloadKind === "image" &&
          downloadStatus === "awaiting_save" &&
          onConfirmImageDownload ? (
            <button
              type="button"
              className={cn(buttonVariants({ size: "default" }), "w-full")}
              onClick={() => onConfirmImageDownload()}
            >
              Save Image
            </button>
          ) : null}
          {downloadKind === "image" &&
          downloadStatus === "error" &&
          onConfirmImageDownload ? (
            <button
              type="button"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "w-full",
              )}
              onClick={() => onConfirmImageDownload()}
            >
              Try Save Image again
            </button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

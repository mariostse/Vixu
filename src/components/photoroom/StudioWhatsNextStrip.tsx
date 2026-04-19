"use client";

import { ArrowRight, Check } from "lucide-react";
import { PHOTOROOM_URLS } from "@/lib/photoroom/urls";
import { trackPhotoroom } from "@/lib/photoroom/analytics";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function StudioWhatsNextStrip({
  projectId,
  open,
  onOpenChange,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="z-[100] bg-black/55 supports-backdrop-filter:backdrop-blur-sm"
        className="z-[101] gap-3 sm:max-w-md"
      >
        <DialogHeader className="gap-1 text-left">
          <DialogTitle className="text-base">What&apos;s next?</DialogTitle>
          <DialogDescription className="text-xs">
            Suggested next steps after your download.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2.5 text-sm">
          <div className="flex min-w-0 items-center gap-2 font-medium text-foreground">
            <Check
              className="text-primary size-4 shrink-0"
              strokeWidth={2.5}
              aria-hidden
            />
            <span className="min-w-0 leading-snug">Download listing images</span>
          </div>
          <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
            (done)
          </span>

          <div className="flex min-w-0 items-center gap-2 font-medium text-foreground">
            <ArrowRight
              className="text-muted-foreground size-4 shrink-0"
              aria-hidden
            />
            <span className="min-w-0 leading-snug">
              Create studio product images
            </span>
          </div>
          <a
            href={PHOTOROOM_URLS.whatsNextPhotoroom}
            target="_blank"
            rel="noopener noreferrer"
            className="text-link text-sm font-medium underline-offset-4 hover:underline"
            aria-label="Open Photoroom to create studio product images (opens in new tab)"
            onClick={() =>
              trackPhotoroom("photoroom_referral_clicked", {
                project_id: projectId,
                content: "whats-next-checklist",
              })
            }
          >
            Photoroom
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}

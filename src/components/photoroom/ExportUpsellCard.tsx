"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PHOTOROOM_URLS } from "@/lib/photoroom/urls";
import { trackPhotoroom } from "@/lib/photoroom/analytics";

function dismissKey(projectId: string) {
  return `photoroom_upsell_dismissed_${projectId}`;
}

type Props = {
  projectId: string;
  /** Parent sets true after first qualifying download in this session. */
  eligible: boolean;
};

export function ExportUpsellCard({ projectId, eligible }: Props) {
  const [dismissed, setDismissed] = useState(false);
  const viewedRef = useRef(false);

  useEffect(() => {
    try {
      if (typeof window === "undefined") return;
      if (localStorage.getItem(dismissKey(projectId)) === "1") {
        setDismissed(true);
      }
    } catch {
      /* ignore */
    }
  }, [projectId]);

  useEffect(() => {
    if (!eligible || dismissed) return;
    if (viewedRef.current) return;
    viewedRef.current = true;
    trackPhotoroom("photoroom_upsell_viewed", { project_id: projectId });
  }, [eligible, dismissed, projectId]);

  if (!eligible || dismissed) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(dismissKey(projectId), "1");
    } catch {
      /* ignore */
    }
    setDismissed(true);
    trackPhotoroom("photoroom_upsell_dismissed", { project_id: projectId });
  };

  return (
    <div className="border-border bg-muted/40 relative rounded-lg border p-4 pr-10">
      <button
        type="button"
        onClick={dismiss}
        className="text-muted-foreground hover:text-foreground absolute right-2 top-2 rounded-md p-1"
        aria-label="Dismiss Photoroom upsell"
      >
        <X className="size-4" aria-hidden />
      </button>
      <h3 className="text-foreground pr-6 text-sm font-semibold">
        Take your product images further
      </h3>
      <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
        Photoroom turns plain product photos into studio-quality assets —
        background removal, lighting, scenes, and more.
      </p>
      <ul className="text-muted-foreground mt-3 list-inside list-disc space-y-1 text-xs leading-relaxed">
        <li>White-background product photos for listings</li>
        <li>Scene generation and lifestyle visuals</li>
        <li>Bulk editing for full product catalogs</li>
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href={PHOTOROOM_URLS.exportTryFree}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ size: "sm" }))}
          aria-label="Try Photoroom free (opens in new tab)"
          onClick={() =>
            trackPhotoroom("photoroom_upsell_clicked", {
              project_id: projectId,
              content: "try-free",
            })
          }
        >
          Try Photoroom free
        </a>
        <a
          href={PHOTOROOM_URLS.exportApi}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          aria-label="Explore the Photoroom API (opens in new tab)"
          onClick={() =>
            trackPhotoroom("photoroom_upsell_clicked", {
              project_id: projectId,
              content: "api-link",
            })
          }
        >
          Explore the Photoroom API
        </a>
      </div>
      <p className="text-muted-foreground mt-3 text-right text-[10px]">
        Powered by Photoroom
      </p>
    </div>
  );
}

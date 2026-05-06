"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ImageQAResult } from "@/lib/media/types";
import { ImageQAScoreBar } from "@/components/photoroom/ImageQAScoreBar";
import { PhotoroomReferralPanel } from "@/components/photoroom/PhotoroomReferralPanel";
import { persistHeroFromRemoteUrl } from "@/actions/photoroom-hero";
import { Loader2 } from "lucide-react";

type Props = {
  projectId: string;
  heroImageUrl: string | null;
  productTitle: string;
};

export default function ExtractPhotoroomClient({
  projectId,
  heroImageUrl,
  productTitle,
}: Props) {
  const router = useRouter();
  const [qa, setQa] = useState<ImageQAResult | null>(null);
  const [qaLoading, setQaLoading] = useState(false);
  const [heroOverride, setHeroOverride] = useState<string | null>(null);

  const displayHero = heroOverride ?? heroImageUrl;

  const qaForDisplay = heroImageUrl ? qa : null;

  useEffect(() => {
    if (!heroImageUrl) {
      return;
    }
    let cancelled = false;
    (async () => {
      setQaLoading(true);
      try {
        const res = await fetch("/api/image-qa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ url: heroImageUrl }),
        });
        const raw = (await res.json()) as unknown;
        const data =
          raw &&
          typeof raw === "object" &&
          "score" in raw &&
          typeof (raw as ImageQAResult).score === "number"
            ? (raw as ImageQAResult)
            : {
                score: 70,
                issues: [],
                recommendation: "use_as_is" as const,
                error: true,
              };
        if (!cancelled) setQa(data);
      } catch {
        if (!cancelled) {
          setQa({
            score: 70,
            issues: [],
            recommendation: "use_as_is",
            error: true,
          });
        }
      } finally {
        if (!cancelled) setQaLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [heroImageUrl]);

  const onImageUrlOverride = useCallback(
    async (url: string) => {
      const res = await persistHeroFromRemoteUrl(projectId, url);
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      toast.success("Using updated image");
      setHeroOverride(res.heroUrl);
      router.refresh();
    },
    [projectId, router],
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Review extraction
          </h1>
          <p className="text-muted-foreground text-sm">{productTitle}</p>
        </div>
        <Link
          href={`/projects/${projectId}`}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          Continue to project
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Hero image</CardTitle>
          <CardDescription>
            We score the primary product image for creative quality. Enhancing
            in Photoroom is optional and never blocks your workflow.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {displayHero ? (
            <div className="relative mx-auto max-w-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={displayHero}
                alt=""
                className="border-border aspect-square w-full rounded-lg border object-cover"
              />
              {heroOverride ? (
                <span className="bg-primary text-primary-foreground absolute right-2 top-2 rounded-md px-2 py-0.5 text-xs font-medium">
                  Using updated image
                </span>
              ) : null}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              No hero image found for this project yet. Add product data from the
              project page, then return here if you want to review quality.
            </p>
          )}

          {heroImageUrl && qaLoading ? (
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Analysing image quality…
            </div>
          ) : null}

          {qaForDisplay ? (
            <>
              <ImageQAScoreBar
                score={qaForDisplay.score}
                recommendation={qaForDisplay.recommendation}
              />
              <PhotoroomReferralPanel
                qaResult={qaForDisplay}
                projectId={projectId}
                onImageUrlOverride={onImageUrlOverride}
              />
            </>
          ) : null}

          {!heroImageUrl ? (
            <Link
              href={`/projects/${projectId}`}
              className={cn(buttonVariants({ variant: "secondary", size: "default" }))}
            >
              Go to project
            </Link>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

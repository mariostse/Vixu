"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { duplicateProject } from "@/actions/projects";
import { saveManualProductJson } from "@/actions/manual-product";
import { updateGenerationStudio } from "@/actions/studio";
import type {
  CreativeBrief,
  ProductJson,
  StudioState,
} from "@/types/database";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2,
  Copy,
  Download,
  ExternalLink,
} from "lucide-react";
import {
  PipelineStepper,
  computePipelineIndex,
} from "@/components/pipeline/pipeline-stepper";
import { useStudioShortcuts } from "@/hooks/use-studio-shortcuts";

type GenRow = {
  id: string;
  type: string;
  platform: string | null;
  aspect_ratio: string;
  concept_name: string | null;
  status: string;
  angle_name: string | null;
  studio_json: StudioState | null;
  prompt_json: unknown;
  created_at: string;
};

type AssetRow = {
  id: string;
  generation_id: string;
  file_url: string;
  width: number | null;
  height: number | null;
  metadata_json?: unknown;
};

/** Sentinel for generations with no `platform` set. */
const UNSPECIFIED_PLATFORM = "__unspecified__";

const ASPECT_SORT_ORDER = ["1:1", "4:5", "9:16", "16:9"] as const;

function formatPlatformFilterLabel(value: string): string {
  if (value === UNSPECIFIED_PLATFORM || !value.trim()) return "Unspecified";
  return value
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function compareAspectRatios(a: string, b: string): number {
  const ia = ASPECT_SORT_ORDER.indexOf(a as (typeof ASPECT_SORT_ORDER)[number]);
  const ib = ASPECT_SORT_ORDER.indexOf(b as (typeof ASPECT_SORT_ORDER)[number]);
  const da = ia === -1 ? 99 : ia;
  const db = ib === -1 ? 99 : ib;
  if (da !== db) return da - db;
  return a.localeCompare(b);
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(
      typeof data === "object" && data && "error" in data
        ? String((data as { error: string }).error)
        : res.statusText,
    );
  }
  return data as T;
}

export function ProjectWorkspace({
  projectId,
  defaultTab = "pipeline",
  initialProject,
  initialSnapshot,
  initialGenerations,
  initialAssets,
}: {
  projectId: string;
  defaultTab?: "pipeline" | "studio" | "export";
  initialProject: {
    id: string;
    source_url: string;
    product_title: string | null;
    status: string;
    brand_tone: string | null;
  };
  initialSnapshot: {
    product_json: unknown;
    extracted_text: string | null;
  } | null;
  initialGenerations: GenRow[];
  initialAssets: AssetRow[];
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [product, setProduct] = useState<ProductJson | null>(
    (initialSnapshot?.product_json as ProductJson | null) ?? null,
  );
  const [gens, setGens] = useState(initialGenerations);
  const [assets, setAssets] = useState(initialAssets);
  const [templateId, setTemplateId] = useState<"clean" | "bold" | "luxury">(
    "clean",
  );
  const [uniqueImageCount, setUniqueImageCount] = useState(1);
  const [includeItemTitle, setIncludeItemTitle] = useState(false);
  const [exportIds, setExportIds] = useState<string[]>([]);
  /** `"all"` or a generation `aspect_ratio` value (e.g. `1:1`). */
  const [assetAspectFilter, setAssetAspectFilter] = useState<string>("all");
  /** `"all"`, a `generations.platform` value, or `UNSPECIFIED_PLATFORM`. */
  const [assetPlatformFilter, setAssetPlatformFilter] = useState<string>("all");
  const [tab, setTab] = useState<"pipeline" | "studio" | "export">(
    defaultTab,
  );
  const [activeGen, setActiveGen] = useState<string | null>(
    initialGenerations[0]?.id ?? null,
  );
  const [manualJson, setManualJson] = useState("");

  const [studio, setStudio] = useState<StudioState>({
    headline: "",
    subheadline: "",
    cta: "Shop",
    badge: "New",
    templateId: "clean",
    includeItemTitle: true,
  });

  useEffect(() => {
    const g = gens.find((x) => x.id === activeGen);
    const brief = (
      g?.prompt_json as { brief?: CreativeBrief } | null
    )?.brief;
    const sj = g?.studio_json;
    setStudio({
      headline: sj?.headline ?? brief?.overlay_copy.headline ?? "",
      subheadline: sj?.subheadline ?? brief?.overlay_copy.subhead ?? "",
      cta: sj?.cta ?? brief?.CTA_chip ?? "Shop",
      badge: sj?.badge ?? brief?.badge ?? "New",
      templateId:
        (sj?.templateId as StudioState["templateId"]) ?? "clean",
      includeItemTitle: sj?.includeItemTitle ?? true,
    });
  }, [activeGen, gens]);

  const activeAsset = useMemo(() => {
    if (!activeGen) return null;
    return assets.find((a) => a.generation_id === activeGen) ?? null;
  }, [activeGen, assets]);

  async function runGenerate() {
    setBusy("gen");
    try {
      const genRes = await apiPost<{
        skippedDuplicates?: number;
        created?: unknown[];
      }>("/api/generate", {
        projectId,
        templateId,
        uniqueImageCount,
        includeItemTitle,
      });
      const skipped = genRes.skippedDuplicates ?? 0;
      const n = genRes.created?.length ?? 0;
      if (n === 0 && skipped > 0) {
        toast.message("Nothing new to generate", {
          description: `${skipped} combination(s) already exist for this project.`,
        });
      } else if (skipped > 0) {
        toast.success("Visuals generated", {
          description: `Added ${n} image(s); skipped ${skipped} duplicate(s) already on file.`,
        });
      } else {
        toast.success("Visuals generated");
      }
      window.location.reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setBusy(null);
    }
  }

  async function runRegenerate() {
    if (!activeGen) return;
    setBusy("regen");
    try {
      const res = await apiPost<{ fileUrl: string }>("/api/regenerate", {
        generationId: activeGen,
      });
      setAssets((prev) =>
        prev.map((a) =>
          a.generation_id === activeGen ? { ...a, file_url: res.fileUrl } : a,
        ),
      );
      toast.success("Image regenerated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Regenerate failed");
    } finally {
      setBusy(null);
    }
  }

  async function runExport() {
    if (exportIds.length === 0) {
      toast.error("Select assets to export");
      return;
    }
    setBusy("export");
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ projectId, assetIds: exportIds }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(
          typeof j === "object" && j && "error" in j
            ? String((j as { error: string }).error)
            : res.statusText,
        );
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "vixu-export.zip";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Download started");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  }

  async function persistStudio(merged: StudioState) {
    if (!activeGen) return;
    const res = await updateGenerationStudio(activeGen, merged);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    setGens((prev) =>
      prev.map((g) =>
        g.id === activeGen ? { ...g, studio_json: merged } : g,
      ),
    );
  }

  const saveStudio = useCallback(() => {
    void persistStudio(studio);
  }, [studio, activeGen]);

  useStudioShortcuts(tab === "studio", {
    onRegenerate: () => void runRegenerate(),
    onSave: saveStudio,
    onExport: () => void runExport(),
  });

  async function saveManual() {
    setBusy("manual");
    const res = await saveManualProductJson(projectId, manualJson);
    setBusy(null);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Product JSON saved");
    window.location.reload();
  }

  async function copyProject() {
    setBusy("dup");
    const res = await duplicateProject(projectId);
    setBusy(null);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    if ("projectId" in res && res.projectId) {
      toast.success("Project duplicated");
      window.location.href = `/projects/${res.projectId}`;
    }
  }

  const previews = useMemo(() => {
    const ratios = ["1:1", "4:5", "9:16"] as const;
    return ratios.map((ratio) => {
      const gen = gens.find((g) => g.aspect_ratio === ratio);
      const asset = gen
        ? assets.find((a) => a.generation_id === gen.id)
        : undefined;
      return { ratio, gen, asset };
    });
  }, [gens, assets]);

  const pipeline = useMemo(
    () =>
      computePipelineIndex({
        status: initialProject.status,
        hasProduct: !!product,
        generationCount: gens.length,
        assetCount: assets.length,
      }),
    [
      initialProject.status,
      product,
      gens.length,
      assets.length,
    ],
  );

  const aspectRatioOptions = useMemo(() => {
    const genIdsWithAssets = new Set(assets.map((a) => a.generation_id));
    const ratios = new Set<string>();
    for (const g of gens) {
      if (genIdsWithAssets.has(g.id) && g.aspect_ratio?.trim()) {
        ratios.add(g.aspect_ratio.trim());
      }
    }
    return [...ratios].sort((a, b) => compareAspectRatios(a, b));
  }, [gens, assets]);

  const platformOptions = useMemo(() => {
    const PLATFORM_PRESET_ORDER = [
      "instagram",
      "facebook",
      "tiktok",
      "amazon",
      "shopify",
      "pinterest",
      "google_display",
    ] as const;
    const genIdsWithAssets = new Set(assets.map((a) => a.generation_id));
    const seen = new Set<string>();
    let hasUnspecified = false;
    for (const g of gens) {
      if (!genIdsWithAssets.has(g.id)) continue;
      const p = (g.platform ?? "").trim();
      if (!p) {
        hasUnspecified = true;
      } else {
        seen.add(p);
      }
    }
    const list = [...seen].sort((a, b) => {
      const ia = PLATFORM_PRESET_ORDER.indexOf(
        a.toLowerCase() as (typeof PLATFORM_PRESET_ORDER)[number],
      );
      const ib = PLATFORM_PRESET_ORDER.indexOf(
        b.toLowerCase() as (typeof PLATFORM_PRESET_ORDER)[number],
      );
      const da = ia === -1 ? 99 : ia;
      const db = ib === -1 ? 99 : ib;
      if (da !== db) return da - db;
      return a.localeCompare(b);
    });
    if (hasUnspecified) list.push(UNSPECIFIED_PLATFORM);
    return list;
  }, [gens, assets]);

  const filteredAssets = useMemo(() => {
    const matches = (asset: AssetRow) => {
      const gen = gens.find((g) => g.id === asset.generation_id);
      if (!gen) return false;
      if (
        assetAspectFilter !== "all" &&
        gen.aspect_ratio !== assetAspectFilter
      ) {
        return false;
      }
      if (assetPlatformFilter !== "all") {
        const p = (gen.platform ?? "").trim();
        if (assetPlatformFilter === UNSPECIFIED_PLATFORM) {
          if (p) return false;
        } else if (p !== assetPlatformFilter) {
          return false;
        }
      }
      return true;
    };

    const list = assets.filter(matches);
    return [...list].sort((a, b) => {
      const ga = gens.find((g) => g.id === a.generation_id);
      const gb = gens.find((g) => g.id === b.generation_id);
      const pa = (ga?.platform ?? "").trim();
      const pb = (gb?.platform ?? "").trim();
      const sa = pa || "\uFFFF";
      const sb = pb || "\uFFFF";
      if (sa !== sb) return sa.localeCompare(sb);
      return compareAspectRatios(
        ga?.aspect_ratio ?? "",
        gb?.aspect_ratio ?? "",
      );
    });
  }, [assets, gens, assetAspectFilter, assetPlatformFilter]);

  useEffect(() => {
    if (!activeGen) return;
    if (filteredAssets.length === 0) return;
    if (!filteredAssets.some((a) => a.generation_id === activeGen)) {
      setActiveGen(filteredAssets[0]?.generation_id ?? null);
    }
  }, [filteredAssets, activeGen]);

  useEffect(() => {
    setExportIds((prev) =>
      prev.filter((id) => filteredAssets.some((a) => a.id === id)),
    );
  }, [filteredAssets]);

  useEffect(() => {
    if (
      assetAspectFilter !== "all" &&
      !aspectRatioOptions.includes(assetAspectFilter)
    ) {
      setAssetAspectFilter("all");
    }
  }, [assetAspectFilter, aspectRatioOptions]);

  useEffect(() => {
    if (
      assetPlatformFilter !== "all" &&
      !platformOptions.includes(assetPlatformFilter)
    ) {
      setAssetPlatformFilter("all");
    }
  }, [assetPlatformFilter, platformOptions]);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-3">
          <h1 className="font-heading text-foreground text-xl font-medium tracking-tight">
            {initialProject.product_title || "Project"}
          </h1>
          <a
            href={initialProject.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-primary inline-flex max-w-full items-center gap-1.5 break-all text-xs"
          >
            <ExternalLink className="size-3.5 shrink-0" aria-hidden />
            <span className="font-mono">{initialProject.source_url}</span>
          </a>
          <div className="flex flex-wrap gap-2">
            <Badge
              variant="secondary"
              className="border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] font-medium capitalize tabular-nums"
            >
              {initialProject.status}
            </Badge>
            {initialProject.brand_tone ? (
              <Badge
                variant="outline"
                className="border-primary/40 text-primary"
              >
                {initialProject.brand_tone}
              </Badge>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Back
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={copyProject}
            disabled={busy === "dup"}
          >
            <Copy className="mr-2 size-4" />
            Duplicate
          </Button>
        </div>
      </div>

      <PipelineStepper
        currentIndex={pipeline.index}
        failed={pipeline.failed}
      />

      <Tabs
        value={tab}
        onValueChange={(v) =>
          setTab(v as "pipeline" | "studio" | "export")
        }
      >
        <TabsList className="bg-[color:var(--color-surface-2)] p-1">
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="studio">Studio</TabsTrigger>
          <TabsTrigger value="export">Export</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Manual fallback</CardTitle>
              <CardDescription>
                If scraping fails, paste valid product JSON matching the schema
                (see plan doc) and save.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                className="font-mono text-xs"
                rows={6}
                placeholder='{"product_name":"…","brand":"…",…}'
                value={manualJson}
                onChange={(e) => setManualJson(e.target.value)}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => void saveManual()}
                disabled={busy === "manual" || manualJson.trim().length < 10}
              >
                {busy === "manual" ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Save manual JSON
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Product preview</CardTitle>
              <CardDescription>
                Extracted JSON (review before generating visuals).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {product ? (
                <pre className="bg-muted max-h-80 overflow-auto rounded-md p-4 text-xs">
                  {JSON.stringify(product, null, 2)}
                </pre>
              ) : (
                <p className="text-muted-foreground text-sm">
                  No product data yet. Paste JSON in Manual fallback above, or
                  start a new project from a product URL.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>1. Generate visuals</CardTitle>
              <CardDescription>
                Composites hero imagery with overlays for each brief aspect.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:gap-6">
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs font-medium">
                      Template
                    </Label>
                    <Select
                      value={templateId}
                      onValueChange={(v) =>
                        setTemplateId(v as "clean" | "bold" | "luxury")
                      }
                    >
                      <SelectTrigger className="w-full sm:max-w-[12rem]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="clean">Clean</SelectItem>
                        <SelectItem value="bold">Bold</SelectItem>
                        <SelectItem value="luxury">Luxury</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label
                      htmlFor="unique-image-count"
                      className="text-muted-foreground text-xs font-medium"
                      title="How many different product photos to cycle through when the listing provides multiple images; capped by how many URLs we have."
                    >
                      Unique images
                    </Label>
                    <Select
                      value={String(uniqueImageCount)}
                      onValueChange={(v) => setUniqueImageCount(Number(v))}
                    >
                      <SelectTrigger
                        id="unique-image-count"
                        className="w-full sm:max-w-[12rem]"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map(
                          (n) => (
                            <SelectItem key={n} value={String(n)}>
                              {n}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs font-medium">
                      Options
                    </Label>
                    <div className="flex min-h-8 w-full max-w-[14rem] items-center gap-2 rounded-lg border border-input bg-transparent px-2.5 py-1.5 dark:bg-input/30">
                      <Checkbox
                        id="include-item-title-gen"
                        checked={includeItemTitle}
                        onCheckedChange={(c) =>
                          setIncludeItemTitle(c === true)
                        }
                        className="shrink-0"
                      />
                      <Label
                        htmlFor="include-item-title-gen"
                        className="cursor-pointer text-left text-sm font-normal leading-snug"
                      >
                        Generate with item title
                      </Label>
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  className="h-8 w-full shrink-0 px-4 lg:w-auto lg:min-w-[10.5rem]"
                onClick={runGenerate}
                disabled={busy === "gen" || !product}
              >
                  {busy === "gen" ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : null}
                  Generate visuals
                </Button>
              </div>
              <p className="text-muted-foreground max-w-3xl text-xs leading-relaxed">
                <span className="font-medium text-foreground/80">
                  Unique images:
                </span>{" "}
                each value runs every aspect ratio for that photo (capped by
                URLs on the listing).{" "}
                <span className="font-medium text-foreground/80">
                  Item title:
                </span>{" "}
                when off, output is photo plus gradient only—no product name
                on the image.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1.5">
                <CardTitle>Assets</CardTitle>
                <CardDescription>
                  Generated PNGs for each brief and aspect ratio.
                </CardDescription>
              </div>
              {assets.length > 0 ? (
                <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-end">
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[11rem]">
                    <Label
                      htmlFor="asset-aspect-filter"
                      className="text-muted-foreground text-xs font-medium"
                    >
                      Aspect ratio
                    </Label>
                    <Select
                      value={assetAspectFilter}
                      onValueChange={(v) => {
                        if (v != null) setAssetAspectFilter(v);
                      }}
                    >
                      <SelectTrigger
                        id="asset-aspect-filter"
                        className="w-full"
                      >
                        <SelectValue placeholder="Filter" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All ratios</SelectItem>
                        {aspectRatioOptions.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[11rem]">
                    <Label
                      htmlFor="asset-platform-filter"
                      className="text-muted-foreground text-xs font-medium"
                    >
                      Platform
                    </Label>
                    <Select
                      value={assetPlatformFilter}
                      onValueChange={(v) => {
                        if (v != null) setAssetPlatformFilter(v);
                      }}
                    >
                      <SelectTrigger
                        id="asset-platform-filter"
                        className="w-full"
                      >
                        <SelectValue placeholder="Filter" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All platforms</SelectItem>
                        {platformOptions.map((p) => (
                          <SelectItem key={p} value={p}>
                            {formatPlatformFilterLabel(p)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : null}
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredAssets.map((asset) => {
                const gen = gens.find((g) => g.id === asset.generation_id);
                const render = (asset.metadata_json as { render?: { usedFallback?: boolean; usedImageUrl?: string | null } } | null)?.render;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    className={`text-left ${activeGen === asset.generation_id ? "ring-ring ring-2" : ""}`}
                    onClick={() => setActiveGen(asset.generation_id)}
                  >
                    <div className="relative aspect-square w-full overflow-hidden rounded-md border bg-muted">
                      {/* Native img: works for data URLs, Supabase public URLs, and any CDN without next/image remotePatterns. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.file_url}
                        alt=""
                        className="size-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <p className="mt-2 text-xs font-medium">
                      {gen?.concept_name ?? asset.id}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {gen?.aspect_ratio} ·{" "}
                      {(() => {
                        const plat = (gen?.platform ?? "").trim();
                        return plat
                          ? formatPlatformFilterLabel(plat)
                          : "Unspecified";
                      })()}{" "}
                      · {gen?.status}
                    </p>
                    {render?.usedFallback ? (
                      <p className="mt-1 text-[11px] text-destructive">
                        Hero image fallback (no product photo)
                      </p>
                    ) : render?.usedImageUrl ? (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Hero OK
                      </p>
                    ) : null}
                  </button>
                );
              })}
              {assets.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No assets yet. Generate visuals to populate this grid.
                </p>
              ) : filteredAssets.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No assets match the current aspect ratio or platform filters.
                  Switch to &quot;All&quot; to see everything.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="studio" className="space-y-6">
          <Card className="border-[color:var(--color-border)] shadow-[var(--shadow-md)]">
            <CardHeader>
              <CardTitle>Edit copy & template</CardTitle>
              <CardDescription>
                Changes save to the generation record. Regenerate to bake into
                the image.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-0 lg:flex-row lg:divide-x lg:divide-[color:var(--color-divider)]">
              <div className="space-y-4 lg:w-[320px] lg:shrink-0 lg:pr-6">
                <div className="space-y-2">
                  <Label>Headline</Label>
                  <Input
                    value={studio.headline}
                    onChange={(e) =>
                      setStudio((s) => ({ ...s, headline: e.target.value }))
                    }
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="include-item-title-studio"
                    checked={studio.includeItemTitle !== false}
                    onCheckedChange={(c) =>
                      setStudio((s) => ({
                        ...s,
                        includeItemTitle: c === true,
                      }))
                    }
                  />
                  <Label
                    htmlFor="include-item-title-studio"
                    className="cursor-pointer font-normal"
                  >
                    Include item title when regenerating
                  </Label>
                </div>
                <div className="space-y-2">
                  <Label>Subheadline</Label>
                  <Input
                    value={studio.subheadline}
                    onChange={(e) =>
                      setStudio((s) => ({ ...s, subheadline: e.target.value }))
                    }
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>CTA</Label>
                    <Input
                      value={studio.cta}
                      onChange={(e) =>
                        setStudio((s) => ({ ...s, cta: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Badge</Label>
                    <Input
                      value={studio.badge}
                      onChange={(e) =>
                        setStudio((s) => ({ ...s, badge: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Template</Label>
                  <Select
                    value={studio.templateId}
                    onValueChange={(v) => {
                      const next = {
                        ...studio,
                        templateId: v as StudioState["templateId"],
                      };
                      setStudio(next);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="clean">Clean</SelectItem>
                      <SelectItem value="bold">Bold</SelectItem>
                      <SelectItem value="luxury">Luxury</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void persistStudio(studio)}
                  disabled={!activeGen}
                >
                  Save copy
                </Button>
                <Button
                  type="button"
                  onClick={runRegenerate}
                  disabled={!activeGen || busy === "regen"}
                >
                  {busy === "regen" ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : null}
                  Regenerate image
                </Button>
              </div>
              <div className="min-w-0 flex-1 space-y-3 lg:pl-6">
                <Label>Previews</Label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {previews.map((p) => (
                    <div
                      key={p.ratio}
                      className="border-border rounded-md border p-2"
                    >
                      <p className="text-muted-foreground mb-2 text-center text-xs">
                        {p.ratio}
                      </p>
                      <div
                        className={`relative mx-auto w-full max-w-[240px] overflow-hidden rounded bg-muted ${
                          p.ratio === "4:5"
                            ? "aspect-[4/5]"
                            : p.ratio === "9:16"
                              ? "aspect-[9/16]"
                              : "aspect-square"
                        }`}
                      >
                        {p.asset ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.asset.file_url}
                            alt=""
                            className="size-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="text-muted-foreground flex h-full items-center justify-center text-xs">
                            —
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <Separator />
                <div className="relative aspect-square w-full max-w-md overflow-hidden rounded-md border">
                  {activeAsset ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeAsset.file_url}
                      alt="Preview"
                      className="size-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="text-muted-foreground flex h-full items-center justify-center text-sm">
                      Select an asset from the Pipeline tab
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="export" className="space-y-6">
          <Card className="border-[color:var(--color-border)] shadow-[var(--shadow-sm)]">
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1.5">
                <CardTitle className="font-heading text-lg">
                  Export assets
                </CardTitle>
                <CardDescription>
                  Select assets and download a ZIP with manifest.json. Uses the
                  same filters as Pipeline (aspect ratio and platform).
                </CardDescription>
              </div>
              {assets.length > 0 ? (
                <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-end">
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[11rem]">
                    <Label
                      htmlFor="export-aspect-filter"
                      className="text-muted-foreground text-xs font-medium"
                    >
                      Aspect ratio
                    </Label>
                    <Select
                      value={assetAspectFilter}
                      onValueChange={(v) => {
                        if (v != null) setAssetAspectFilter(v);
                      }}
                    >
                      <SelectTrigger
                        id="export-aspect-filter"
                        className="w-full"
                      >
                        <SelectValue placeholder="Filter" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All ratios</SelectItem>
                        {aspectRatioOptions.map((r) => (
                          <SelectItem key={`exp-${r}`} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[11rem]">
                    <Label
                      htmlFor="export-platform-filter"
                      className="text-muted-foreground text-xs font-medium"
                    >
                      Platform
                    </Label>
                    <Select
                      value={assetPlatformFilter}
                      onValueChange={(v) => {
                        if (v != null) setAssetPlatformFilter(v);
                      }}
                    >
                      <SelectTrigger
                        id="export-platform-filter"
                        className="w-full"
                      >
                        <SelectValue placeholder="Filter" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All platforms</SelectItem>
                        {platformOptions.map((p) => (
                          <SelectItem key={`exp-plat-${p}`} value={p}>
                            {formatPlatformFilterLabel(p)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredAssets.map((a) => (
                  <div
                    key={a.id}
                    className={cn(
                      "flex items-center gap-2 rounded-[var(--radius-md)] border p-3 transition-colors",
                      "border-[color:var(--color-border)] bg-[color:var(--color-surface-2)]",
                      exportIds.includes(a.id) &&
                        "border-primary ring-1 ring-primary/40",
                    )}
                  >
                    <Checkbox
                      checked={exportIds.includes(a.id)}
                      onCheckedChange={(c) =>
                        setExportIds((prev) =>
                          c
                            ? [...prev, a.id]
                            : prev.filter((x) => x !== a.id),
                        )
                      }
                    />
                    <span className="text-xs font-mono">{a.id.slice(0, 8)}…</span>
                  </div>
                ))}
              </div>
              {assets.length > 0 && filteredAssets.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No assets match the current filters. Switch aspect ratio or
                  platform to &quot;All&quot; to see everything.
                </p>
              ) : null}
              <Button
                type="button"
                onClick={runExport}
                disabled={exportIds.length === 0 || busy === "export"}
              >
                {busy === "export" ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Download className="mr-2 size-4" />
                )}
                Download ZIP
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

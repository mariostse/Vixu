"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { duplicateProject } from "@/actions/projects";
import { saveListingImageSelection } from "@/actions/listing-image-selection";
import { saveManualProductJson } from "@/actions/manual-product";
import type {
  CreativeBrief,
  ProductJson,
  StudioState,
} from "@/types/database";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
} from "lucide-react";
import {
  PipelineStepper,
  computePipelineIndex,
} from "@/components/pipeline/pipeline-stepper";
import { useStudioShortcuts } from "@/hooks/use-studio-shortcuts";
import {
  applyListingImageAllowlist,
  parseSelectedListingImageUrls,
} from "@/lib/images/listing-image-selection";
import { imageUrlsFromProductSnapshot } from "@/lib/images/snapshot-candidates";
import { orderedRankedAbsoluteImageUrls } from "@/lib/images/product-image";
import { ExportUpsellCard } from "@/components/photoroom/ExportUpsellCard";
import {
  StudioWhatsNextStrip,
  type StudioWhatsNextDownloadStatus,
} from "@/components/photoroom/StudioWhatsNextStrip";
import { logEventClient } from "@/lib/analytics/log-event.client";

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

/** Matches `generationDedupeKey` in `/api/generate` (5 pipe-separated parts). */
function parseGenerationDedupeKey(key: string | undefined): {
  angleId: string;
  imageSlot: string;
  aspectRatio: string;
  templateId: string;
  includeItemTitle: string;
} | null {
  if (!key || typeof key !== "string") return null;
  const parts = key.split("|");
  if (parts.length !== 5) return null;
  return {
    angleId: parts[0],
    imageSlot: parts[1],
    aspectRatio: parts[2],
    templateId: parts[3],
    includeItemTitle: parts[4],
  };
}

function findGenerationForPreviewSlot(
  all: GenRow[],
  active: GenRow | undefined,
  targetAspect: string,
): GenRow | undefined {
  if (!active) {
    return all.find((g) => g.aspect_ratio === targetAspect);
  }
  const activeParts = parseGenerationDedupeKey(active.studio_json?.dedupeKey);
  if (activeParts) {
    const match = all.find((g) => {
      const p = parseGenerationDedupeKey(g.studio_json?.dedupeKey);
      if (!p) return false;
      return (
        p.aspectRatio === targetAspect &&
        p.angleId === activeParts.angleId &&
        p.imageSlot === activeParts.imageSlot &&
        p.templateId === activeParts.templateId &&
        p.includeItemTitle === activeParts.includeItemTitle
      );
    });
    if (match) return match;
  }
  const plat = (active.platform ?? "").trim().toLowerCase();
  const concept = (active.concept_name ?? "").trim();
  const soft = all.find(
    (g) =>
      g.aspect_ratio === targetAspect &&
      (g.platform ?? "").trim().toLowerCase() === plat &&
      (g.concept_name ?? "").trim() === concept,
  );
  if (soft) return soft;
  return all.find((g) => g.aspect_ratio === targetAspect);
}

/** One key per distinct creative (same slot/template/title flag; any aspect). */
function creativeSuiteKey(g: GenRow): string {
  const p = parseGenerationDedupeKey(g.studio_json?.dedupeKey);
  if (p) {
    return [p.angleId, p.imageSlot, p.templateId, p.includeItemTitle].join("\0");
  }
  const plat = (g.platform ?? "").trim().toLowerCase();
  const concept = (g.concept_name ?? "").trim();
  return ["legacy", plat, concept].join("\0");
}

const STRIP_ASPECT_PREF = ["1:1", "4:5", "9:16", "16:9"] as const;

function pickStudioStripRepresentative(
  group: GenRow[],
  assetRows: AssetRow[],
): GenRow | undefined {
  const withAsset = group.filter((g) =>
    assetRows.some((a) => a.generation_id === g.id),
  );
  if (withAsset.length === 0) return undefined;
  return [...withAsset].sort((a, b) => {
    const ia = STRIP_ASPECT_PREF.indexOf(
      a.aspect_ratio as (typeof STRIP_ASPECT_PREF)[number],
    );
    const ib = STRIP_ASPECT_PREF.indexOf(
      b.aspect_ratio as (typeof STRIP_ASPECT_PREF)[number],
    );
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  })[0];
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
  } catch (e) {
    const base = e instanceof Error ? e.message : "Fetch failed";
    throw new Error(
      `${base} If DevTools shows net::ERR_BLOCKED_BY_CLIENT, a browser extension blocked this request—allow ${typeof window !== "undefined" ? window.location.hostname : "this site"} or try with extensions off.`,
    );
  }
  const rawText = await res.text().catch(() => "");
  let data: unknown = {};
  try {
    data = rawText ? (JSON.parse(rawText) as unknown) : {};
  } catch {
    data =
      rawText.trim().length > 0
        ? { error: rawText.trim().slice(0, 500) }
        : {};
  }
  const payload = data as T & { error?: string };
  if (!res.ok) {
    const fromJson =
      typeof payload === "object" &&
      payload &&
      typeof payload.error === "string" &&
      payload.error.length > 0
        ? payload.error
        : null;
    const fallback =
      res.status === 502 || res.status === 503 || res.status === 504
        ? "Gateway timeout or overload (502/503/504). Generating is heavy—use fewer selected listing photos, wait a minute, then retry. On Netlify, long requests can hit platform limits."
        : (res.statusText?.trim() || `Request failed (${res.status})`);
    throw new Error(fromJson ?? fallback);
  }
  return data as T;
}

/** Butter hover / press — same tokens as `variant="default"` in `button.tsx`. */
const STUDIO_DOWNLOAD_OUTLINE_HOVER =
  "transition-[colors,transform,box-shadow] duration-150 hover:border-foreground/20 hover:bg-[color:var(--color-primary-hover)] hover:text-primary-foreground active:scale-[0.98] active:bg-[color:var(--color-primary-active)]";

export function ProjectWorkspace({
  projectId,
  defaultTab = "pipeline",
  initialProject,
  initialSnapshot,
  initialGenerations,
  initialAssets,
}: {
  projectId: string;
  defaultTab?: "pipeline" | "studio";
  initialProject: {
    id: string;
    source_url: string;
    product_title: string | null;
    status: string;
    brand_tone: string | null;
  };
  initialSnapshot: {
    id?: string;
    product_json: unknown;
    extracted_text: string | null;
    hero_image_url?: string | null;
    gallery_urls?: unknown;
    gallery_json?: unknown;
    metadata_json?: unknown;
  } | null;
  initialGenerations: GenRow[];
  initialAssets: AssetRow[];
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [product] = useState<ProductJson | null>(
    (initialSnapshot?.product_json as ProductJson | null) ?? null,
  );
  const [gens] = useState(initialGenerations);
  const [assets] = useState(initialAssets);
  const [tab, setTab] = useState<"pipeline" | "studio">(
    defaultTab === "studio" ? "studio" : "pipeline",
  );
  const [activeGen, setActiveGen] = useState<string | null>(
    initialGenerations[0]?.id ?? null,
  );

  const resolvedActiveGen = useMemo(() => {
    if (gens.length === 0) return null;
    if (!activeGen || !gens.some((g) => g.id === activeGen)) {
      return gens[0]?.id ?? null;
    }
    return activeGen;
  }, [gens, activeGen]);

  const [manualJson, setManualJson] = useState(() => {
    const template = {
      product_name: initialProject.product_title || "[Product name from listing]",
      brand: "[Brand name]",
      category: "[e.g. Electronics, Fashion, Home & Garden]",
      audience: "[e.g. Tech enthusiasts, Young professionals]",
      price: "[e.g. 49.99]",
      currency: "[e.g. USD, GBP, EUR]",
      key_features: ["[Feature 1]", "[Feature 2]", "[Feature 3]"],
      benefits: ["[Benefit 1]", "[Benefit 2]"],
      materials: ["[Material 1]"],
      colors: ["[Color 1]"],
      use_cases: ["[Use case 1]"],
      claims: ["[Claim 1]"],
      proof_points: ["[Proof 1]"],
      style_keywords: ["[Style 1]", "[Style 2]"],
      image_urls: ["[Full URL to product image 1]", "[Full URL to product image 2]"],
      risks_or_missing_info: ["[Any missing or unclear info]"],
    };
    const comment = `// Source: ${initialProject.source_url}\n// Edit the fields below, then click "Save manual JSON"\n`;
    return comment + JSON.stringify(template, null, 2);
  });
  const [manualFallbackOpen, setManualFallbackOpen] = useState(false);
  const [productPreviewOpen, setProductPreviewOpen] = useState(false);
  const [photoroomUpsellEligible, setPhotoroomUpsellEligible] =
    useState(false);
  const [whatsNextDialogOpen, setWhatsNextDialogOpen] = useState(false);
  const [whatsNextDownloadStatus, setWhatsNextDownloadStatus] =
    useState<StudioWhatsNextDownloadStatus>("done");
  const [whatsNextDownloadKind, setWhatsNextDownloadKind] = useState<
    "zip" | "image"
  >("zip");
  const [whatsNextPendingAsset, setWhatsNextPendingAsset] =
    useState<AssetRow | null>(null);
  const imageDownloadInFlight = useRef(false);
  const imagesViewedTracked = useRef(false);

  // Track when images are first viewed
  useEffect(() => {
    if (imagesViewedTracked.current) return;
    if (gens.length > 0 && assets.length > 0) {
      imagesViewedTracked.current = true;
      logEventClient("images_viewed", {
        project_id: projectId,
        generation_count: gens.length,
        asset_count: assets.length,
      });
    }
  }, [gens.length, assets.length, projectId]);

  const studio = useMemo((): StudioState => {
    const g = resolvedActiveGen
      ? gens.find((x) => x.id === resolvedActiveGen)
      : undefined;
    const brief = (
      g?.prompt_json as { brief?: CreativeBrief } | null
    )?.brief;
    const sj = g?.studio_json;
    return {
      headline: "",
      subheadline: "",
      cta: sj?.cta ?? brief?.CTA_chip ?? "Shop",
      badge: sj?.badge ?? brief?.badge ?? "New",
      templateId:
        (sj?.templateId as StudioState["templateId"]) ?? "clean",
      includeItemTitle: false,
    };
  }, [resolvedActiveGen, gens]);

  function selectWorkspaceTab(nextTab: "pipeline" | "studio") {
    setTab(nextTab);
    const nextUrl =
      nextTab === "studio"
        ? `/projects/${projectId}?tab=studio`
        : `/projects/${projectId}`;
    window.history.replaceState(null, "", nextUrl);
  }

  const activeAsset = useMemo(() => {
    if (!resolvedActiveGen) return null;
    return assets.find((a) => a.generation_id === resolvedActiveGen) ?? null;
  }, [resolvedActiveGen, assets]);

  const rankedHeroUrls = useMemo(() => {
    const pj =
      product ?? (initialSnapshot?.product_json as ProductJson | null);
    if (!pj) return [];
    const candidates = imageUrlsFromProductSnapshot({
      hero_image_url: initialSnapshot?.hero_image_url,
      product_image_urls: pj.image_urls,
      variant_image_urls: pj.variant_image_urls,
      gallery_urls: initialSnapshot?.gallery_urls,
      gallery_json: initialSnapshot?.gallery_json,
    });
    return orderedRankedAbsoluteImageUrls(
      candidates,
      initialProject.source_url,
    );
  }, [product, initialSnapshot, initialProject.source_url]);

  const effectiveListingUrls = useMemo(
    () =>
      applyListingImageAllowlist(
        rankedHeroUrls,
        parseSelectedListingImageUrls(initialSnapshot?.metadata_json),
      ),
    [rankedHeroUrls, initialSnapshot?.metadata_json],
  );

  const listingPreviewSlot = useMemo(() => {
    const g = resolvedActiveGen
      ? gens.find((x) => x.id === resolvedActiveGen)
      : undefined;
    const slot = parseGenerationDedupeKey(g?.studio_json?.dedupeKey)
      ?.imageSlot;
    const n = effectiveListingUrls.length;
    if (n === 0) return 0;
    if (slot === undefined || Number.isNaN(Number(slot))) return 0;
    return Math.min(Math.max(0, Number(slot)), n - 1);
  }, [resolvedActiveGen, gens, effectiveListingUrls]);

  const listingPickerBaseline = useMemo((): string[] => {
    const ranked = rankedHeroUrls;
    const saved = parseSelectedListingImageUrls(
      initialSnapshot?.metadata_json,
    );
    const allow = new Set(ranked);
    const keep = saved.filter((u) => allow.has(u));
    return keep.length > 0 ? keep : [...ranked];
  }, [rankedHeroUrls, initialSnapshot?.metadata_json]);

  const [listingPickerUrls, setListingPickerUrls] = useState<string[]>(
    () => listingPickerBaseline,
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset local picker when ranked URLs / saved selection change
    setListingPickerUrls(listingPickerBaseline);
  }, [listingPickerBaseline]);

  function toggleListingPickerUrl(url: string) {
    setListingPickerUrls((prev) => {
      const i = prev.indexOf(url);
      if (i >= 0) {
        if (prev.length <= 1) return prev;
        return prev.filter((x) => x !== url);
      }
      return [...prev, url];
    });
  }

  const downloadAssetFile = useCallback((asset: AssetRow) => {
    // Track image download event
    logEventClient("image_downloaded", {
      project_id: projectId,
      asset_id: asset.id,
    });
    
    setWhatsNextDownloadKind("image");
    setWhatsNextDownloadStatus("awaiting_save");
    setWhatsNextPendingAsset(asset);
    setWhatsNextDialogOpen(true);
  }, [projectId]);

  const executeWhatsNextImageDownload = useCallback(async () => {
    const asset = whatsNextPendingAsset;
    if (!asset || imageDownloadInFlight.current) return;
    imageDownloadInFlight.current = true;
    setWhatsNextDownloadStatus("loading");
    const gen = gens.find((g) => g.id === asset.generation_id);
    const plat = (gen?.platform ?? "").trim() || "image";
    const safePlat = plat.replace(/[^a-z0-9_-]+/gi, "-").slice(0, 32);
    const base = `vixu-${(gen?.aspect_ratio ?? "1-1").replace(":", "-")}-${safePlat}-${asset.id.slice(0, 8)}`;
    try {
      const res = await fetch(asset.file_url);
      if (!res.ok) throw new Error("Bad response");
      const blob = await res.blob();
      const ext = blob.type.includes("jpeg") ? "jpg" : "png";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${base}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Download started");
      setWhatsNextDownloadStatus("done");
      setPhotoroomUpsellEligible(true);
    } catch {
      toast.error("Could not download — opened in a new tab.");
      window.open(asset.file_url, "_blank", "noopener,noreferrer");
      setWhatsNextDownloadStatus("error");
      setPhotoroomUpsellEligible(true);
    } finally {
      imageDownloadInFlight.current = false;
    }
  }, [gens, whatsNextPendingAsset]);

  const handleWhatsNextOpenChange = useCallback((next: boolean) => {
    setWhatsNextDialogOpen(next);
    if (!next) {
      setWhatsNextPendingAsset(null);
    }
  }, []);

  async function runGenerate() {
    if (listingPickerUrls.length === 0) {
      toast.error("Select at least one listing image in Assets.");
      return;
    }
    setBusy("gen");
    try {
      const saveRes = await saveListingImageSelection(
        projectId,
        listingPickerUrls,
      );
      if ("error" in saveRes && saveRes.error) {
        toast.error(saveRes.error);
        return;
      }
      const genRes = await apiPost<{
        skippedDuplicates?: number;
        created?: unknown[];
      }>("/api/generate", {
        projectId,
        templateId: studio.templateId,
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
      selectWorkspaceTab("studio");
      window.location.href = `/projects/${projectId}?tab=studio`;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generation failed";
      toast.error(msg, {
        duration: 12_000,
        description:
          /502|503|504|timed out|Netlify|BLOCKED_BY_CLIENT/i.test(msg)
            ? "Allowlist this site in ad blockers if needed; select fewer listing photos to shorten generate."
            : undefined,
      });
    } finally {
      setBusy(null);
    }
  }

  async function runExportZip() {
    const assetIds = assets.map((a) => a.id);
    if (assetIds.length === 0) {
      toast.error("No assets to export");
      return;
    }
    setWhatsNextDownloadKind("zip");
    setWhatsNextDownloadStatus("loading");
    setWhatsNextPendingAsset(null);
    setWhatsNextDialogOpen(true);
    setBusy("export");
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ projectId, assetIds }),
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
      setWhatsNextDownloadStatus("done");
      setPhotoroomUpsellEligible(true);
    } catch (e) {
      setWhatsNextDownloadStatus("error");
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  }

  useStudioShortcuts(tab === "studio", {
    onExport: () => void runExportZip(),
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
    const active = resolvedActiveGen
      ? gens.find((g) => g.id === resolvedActiveGen)
      : undefined;
    return ratios.map((ratio) => {
      const gen = findGenerationForPreviewSlot(gens, active, ratio);
      const asset = gen
        ? assets.find((a) => a.generation_id === gen.id)
        : undefined;
      return { ratio, gen, asset };
    });
  }, [gens, assets, resolvedActiveGen]);

  /** One entry per creative suite (aspects are shown in Previews above). */
  const studioSelectStripItems = useMemo(() => {
    const byKey = new Map<string, GenRow[]>();
    for (const g of gens) {
      if (!assets.some((a) => a.generation_id === g.id)) continue;
      const k = creativeSuiteKey(g);
      const arr = byKey.get(k) ?? [];
      arr.push(g);
      byKey.set(k, arr);
    }
    const reps: GenRow[] = [];
    for (const [, group] of byKey) {
      const rep = pickStudioStripRepresentative(group, assets);
      if (rep) reps.push(rep);
    }
    reps.sort((a, b) => {
      const pa = parseGenerationDedupeKey(a.studio_json?.dedupeKey);
      const pb = parseGenerationDedupeKey(b.studio_json?.dedupeKey);
      if (pa && pb) {
        const sa = Number(pa.imageSlot);
        const sb = Number(pb.imageSlot);
        if (!Number.isNaN(sa) && !Number.isNaN(sb) && sa !== sb) return sa - sb;
        const c = pa.templateId.localeCompare(pb.templateId);
        if (c !== 0) return c;
      }
      return a.id.localeCompare(b.id);
    });
    return reps.map((gen) => ({
      gen,
      asset: assets.find((a) => a.generation_id === gen.id)!,
    }));
  }, [gens, assets]);

  const activeGenRow = useMemo(
    () =>
      resolvedActiveGen
        ? gens.find((g) => g.id === resolvedActiveGen)
        : undefined,
    [resolvedActiveGen, gens],
  );

  /** One row per aspect ratio for the *selected* creative only (same suite as active gen). */
  const individualFilesForActiveCreative = useMemo(() => {
    if (!activeGenRow) return [];
    const active = activeGenRow;
    const suiteKey = creativeSuiteKey(active);
    const aspects = new Set<string>();
    for (const g of gens) {
      if (creativeSuiteKey(g) !== suiteKey) continue;
      if (!assets.some((a) => a.generation_id === g.id)) continue;
      aspects.add(g.aspect_ratio);
    }
    const aspectList = [...aspects].sort((a, b) => {
      const ia = STRIP_ASPECT_PREF.indexOf(
        a as (typeof STRIP_ASPECT_PREF)[number],
      );
      const ib = STRIP_ASPECT_PREF.indexOf(
        b as (typeof STRIP_ASPECT_PREF)[number],
      );
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    const rows: { aspect: string; asset: AssetRow }[] = [];
    for (const aspect of aspectList) {
      const gen = findGenerationForPreviewSlot(gens, active, aspect);
      if (!gen) continue;
      const asset = assets.find((a) => a.generation_id === gen.id);
      if (!asset) continue;
      rows.push({ aspect, asset });
    }
    return rows;
  }, [activeGenRow, gens, assets]);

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
            className="text-muted-foreground hover:text-link inline-flex max-w-full items-center gap-1.5 break-all text-xs"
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
                className="border-[color:var(--color-link)]/35 text-[color:var(--color-link)]"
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
        onValueChange={(v) => selectWorkspaceTab(v as "pipeline" | "studio")}
      >
        <TabsList className="bg-[color:var(--color-surface-2)] p-1">
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="studio">Studio</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <CardTitle>Assets</CardTitle>
                  <CardDescription>
                    Choose listing photos, then use{" "}
                    <span className="font-medium">Open in Studio</span> to save
                    your selection, generate creatives, and jump to the Studio
                    tab.{" "}
                    <Link
                      href={`/projects/${projectId}/extract`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      Review hero image quality
                    </Link>
                  </CardDescription>
                  {rankedHeroUrls.length > 0 ? (
                    <p className="text-muted-foreground text-[11px] leading-snug">
                      {listingPickerUrls.length} of {rankedHeroUrls.length}{" "}
                      selected (re-scrape clears a custom pick).
                    </p>
                  ) : null}
                </div>
                {rankedHeroUrls.length > 0 ? (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void runGenerate()}
                      disabled={
                        busy === "gen" ||
                        !product ||
                        listingPickerUrls.length === 0
                      }
                    >
                      {busy === "gen" ? (
                        <Loader2 className="mr-2 size-4 animate-spin" />
                      ) : null}
                      Open in Studio
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setListingPickerUrls([...rankedHeroUrls])
                      }
                      disabled={
                        busy === "gen" ||
                        (rankedHeroUrls.every((u) =>
                          listingPickerUrls.includes(u),
                        ) &&
                          listingPickerUrls.length === rankedHeroUrls.length)
                      }
                    >
                      Select all
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setListingPickerUrls([])}
                      disabled={
                        busy === "gen" || listingPickerUrls.length === 0
                      }
                    >
                      Unselect all
                    </Button>
                  </div>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rankedHeroUrls.map((url, i) => {
                const picked = listingPickerUrls.includes(url);
                return (
                <label
                  key={url}
                  className={cn(
                    "border-border block cursor-pointer rounded-md border p-2 transition-[background-color,border-color,box-shadow]",
                    picked
                      ? "border-primary/50 bg-[color:color-mix(in_srgb,var(--color-charcoal)_14%,var(--color-surface-2))] shadow-[var(--shadow-sm)]"
                      : "bg-[color:var(--color-surface-2)] hover:border-primary/45",
                  )}
                  aria-label={`Listing photo ${i + 1} of ${rankedHeroUrls.length}, ${picked ? "selected" : "not selected"}. Selected photos are used when you click Open in Studio to generate.`}
                >
                  <div className="flex gap-2">
                    <Checkbox
                      id={`listing-pick-${i}`}
                      checked={listingPickerUrls.includes(url)}
                      onCheckedChange={() => toggleListingPickerUrl(url)}
                      className="mt-1 shrink-0"
                      aria-label={`Include listing image ${i + 1} in generation`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="relative aspect-square w-full overflow-hidden rounded-md border bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt=""
                          className="size-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <p className="mt-2 text-xs font-medium">
                        Photo {i + 1} of {rankedHeroUrls.length}
                      </p>
                      <p
                        className="text-muted-foreground truncate font-mono text-[11px]"
                        title={url}
                      >
                        {url}
                      </p>
                    </div>
                  </div>
                </label>
                );
              })}
              {rankedHeroUrls.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No listing images found yet. Add product data from a URL or
                  manual JSON below, then use Generate visuals in the Studio tab.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="min-w-0 space-y-1">
                <CardTitle>Manual fallback</CardTitle>
                {manualFallbackOpen ? (
                  <CardDescription>
                    Edit the pre-filled template with your product details and save.
                  </CardDescription>
                ) : (
                  <p className="text-muted-foreground text-sm leading-snug">
                    A JSON template is ready. Expand to edit and save.
                  </p>
                )}
              </div>
              <CardAction>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0 gap-1.5"
                  aria-expanded={manualFallbackOpen}
                  onClick={() => setManualFallbackOpen((o) => !o)}
                >
                  {manualFallbackOpen ? (
                    <>
                      <ChevronUp className="size-4" aria-hidden />
                      Collapse
                    </>
                  ) : (
                    <>
                      <ChevronDown className="size-4" aria-hidden />
                      Expand
                    </>
                  )}
                </Button>
              </CardAction>
            </CardHeader>
            {manualFallbackOpen ? (
              <CardContent className="space-y-3">
                <Textarea
                  className="font-mono text-xs"
                  rows={12}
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
            ) : null}
          </Card>

          <Card>
            <CardHeader>
              <div className="min-w-0 space-y-1">
                <CardTitle>Product preview</CardTitle>
                {productPreviewOpen ? (
                  <CardDescription>
                    Extracted JSON (review before generating in Studio).
                  </CardDescription>
                ) : (
                  <p className="text-muted-foreground text-sm leading-snug">
                    {product
                      ? "Product JSON is loaded. Expand to review the full payload."
                      : "No product data yet. Expand for details, or use Manual fallback."}
                  </p>
                )}
              </div>
              <CardAction>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0 gap-1.5"
                  aria-expanded={productPreviewOpen}
                  onClick={() => setProductPreviewOpen((o) => !o)}
                >
                  {productPreviewOpen ? (
                    <>
                      <ChevronUp className="size-4" aria-hidden />
                      Collapse
                    </>
                  ) : (
                    <>
                      <ChevronDown className="size-4" aria-hidden />
                      Expand
                    </>
                  )}
                </Button>
              </CardAction>
            </CardHeader>
            {productPreviewOpen ? (
              <CardContent>
                {product ? (
                  <pre className="bg-muted max-h-80 overflow-auto rounded-md p-4 text-xs">
                    {JSON.stringify(product, null, 2)}
                  </pre>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    No product data yet. Open Manual fallback to paste JSON, or
                    start a new project from a product URL.
                  </p>
                )}
              </CardContent>
            ) : null}
          </Card>
        </TabsContent>

        <TabsContent value="studio" className="space-y-6">
          <Card className="border-[color:var(--color-border)] shadow-[var(--shadow-md)]">
            <CardHeader className="space-y-0">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <CardTitle>Studio</CardTitle>
                  <CardDescription>
                    Preview and download generated creatives. To create new
                    visuals, use{" "}
                    <span className="font-medium">Pipeline → Open in Studio</span>
                    .
                  </CardDescription>
                </div>
                <div className="shrink-0 sm:self-start">
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      "h-11 gap-2 px-5 text-sm sm:min-w-0",
                      STUDIO_DOWNLOAD_OUTLINE_HOVER,
                    )}
                    onClick={() => void runExportZip()}
                    disabled={assets.length === 0 || busy === "export"}
                  >
                    {busy === "export" ? (
                      <Loader2 className="size-5 animate-spin" aria-hidden />
                    ) : (
                      <Download className="size-5 shrink-0" aria-hidden />
                    )}
                    Download all (ZIP)
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="min-w-0 space-y-3">
                <Label>Previews</Label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {previews.map((p) => {
                    const listingRefUrl =
                      effectiveListingUrls.length > 0
                        ? effectiveListingUrls[
                            Math.min(
                              listingPreviewSlot,
                              effectiveListingUrls.length - 1,
                            )
                          ]
                        : undefined;
                    return (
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
                        ) : listingRefUrl ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={listingRefUrl}
                              alt=""
                              className="size-full object-cover opacity-90"
                              loading="lazy"
                            />
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/90 to-transparent px-1 py-1.5">
                              <p className="text-center text-[10px] leading-tight text-foreground/90">
                                Listing photo — generate to see the composite
                                here
                              </p>
                            </div>
                          </>
                        ) : (
                          <div className="text-muted-foreground flex h-full items-center justify-center text-xs">
                            —
                          </div>
                        )}
                      </div>
                      {p.asset ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={cn(
                            "mt-2 w-full",
                            STUDIO_DOWNLOAD_OUTLINE_HOVER,
                          )}
                          onClick={() => void downloadAssetFile(p.asset!)}
                        >
                          <Download className="mr-1.5 size-3.5" aria-hidden />
                          Download
                        </Button>
                      ) : null}
                    </div>
                    );
                  })}
                </div>
                <Separator />
                <div className="flex flex-col gap-5 md:flex-row md:items-start md:gap-8">
                  {studioSelectStripItems.length > 0 ? (
                    <div className="shrink-0 space-y-2 md:w-auto">
                      <Label className="text-muted-foreground text-xs">
                        Select creative
                      </Label>
                      <div className="grid w-[10.5rem] grid-cols-2 gap-2">
                        {studioSelectStripItems.map(({ gen, asset }, idx) => {
                          const selected =
                            !!activeGenRow &&
                            creativeSuiteKey(activeGenRow) ===
                              creativeSuiteKey(gen);
                          const slot = parseGenerationDedupeKey(
                            gen.studio_json?.dedupeKey,
                          )?.imageSlot;
                          const slotLabel =
                            slot !== undefined && !Number.isNaN(Number(slot))
                              ? `Photo ${Number(slot) + 1}`
                              : `Creative ${idx + 1}`;
                          return (
                            <button
                              key={creativeSuiteKey(gen)}
                              type="button"
                              onClick={() => setActiveGen(gen.id)}
                              className={cn(
                                "w-full min-w-0 overflow-hidden rounded-md border bg-muted text-left transition-shadow",
                                selected && "ring-ring ring-2",
                              )}
                            >
                              <div className="relative aspect-square w-full">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={asset.file_url}
                                  alt={`${slotLabel} preview`}
                                  className="size-full object-cover"
                                  loading="lazy"
                                />
                              </div>
                              <p className="text-muted-foreground truncate px-1 py-1 text-[10px] leading-tight">
                                {slotLabel}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                  <div
                    className={cn(
                      "min-w-0 flex-1 space-y-2",
                      studioSelectStripItems.length === 0 && "w-full",
                      studioSelectStripItems.length > 0 &&
                        "md:border-border/60 md:border-l md:pl-6",
                    )}
                  >
                    <div>
                      <Label className="text-muted-foreground text-xs">
                        Download by aspect ratio
                      </Label>
                      <p className="text-muted-foreground mt-1 text-[11px] leading-snug md:max-w-md">
                        Each row is a format for the creative selected
                        {studioSelectStripItems.length > 0
                          ? " on the left"
                          : " above"}
                        . Only ratios generated for that photo are listed.
                      </p>
                    </div>
                    <div className="max-h-52 space-y-2 overflow-y-auto pr-0.5 md:max-h-[min(22rem,70vh)]">
                      {assets.length === 0 ? (
                        <p className="text-muted-foreground text-sm">
                          No renders yet. Use{" "}
                          <span className="font-medium">Pipeline → Open in Studio</span>{" "}
                          to generate creatives.
                        </p>
                      ) : !activeGenRow ? (
                        <p className="text-muted-foreground text-sm">
                          Select a creative
                          {studioSelectStripItems.length > 0
                            ? " on the left"
                            : " above"}{" "}
                          to download by aspect ratio.
                        </p>
                      ) : individualFilesForActiveCreative.length === 0 ? (
                        <p className="text-muted-foreground text-sm">
                          No finished files for this creative yet. Generate from
                          Pipeline if needed.
                        </p>
                      ) : (
                        <ul className="space-y-2" role="list">
                          {individualFilesForActiveCreative.map(
                            ({ aspect, asset }) => (
                              <li
                                key={aspect}
                                className="grid grid-cols-[minmax(4.5rem,6rem)_auto] items-center gap-3 rounded-lg border border-border/80 bg-[color:var(--color-surface-2)] px-3 py-2.5 sm:gap-4"
                              >
                                <span
                                  className="text-foreground text-sm font-semibold tabular-nums tracking-tight"
                                  title={aspect}
                                >
                                  {aspect}
                                </span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className={cn(
                                    "h-8 w-full max-w-[9.5rem] justify-self-end px-3 text-xs sm:max-w-none sm:min-w-[6.75rem]",
                                    STUDIO_DOWNLOAD_OUTLINE_HOVER,
                                  )}
                                  onClick={() => void downloadAssetFile(asset)}
                                >
                                  <Download className="mr-1.5 size-3.5 shrink-0" aria-hidden />
                                  Download
                                </Button>
                              </li>
                            ),
                          )}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
                <Separator />
                <div className="space-y-2">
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
                      <div className="text-muted-foreground flex h-full items-center justify-center px-4 text-center text-sm">
                        Select a creative from the strip above, or generate
                        visuals first
                      </div>
                    )}
                  </div>
                  {activeAsset ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={cn(
                        "max-w-md",
                        STUDIO_DOWNLOAD_OUTLINE_HOVER,
                      )}
                      onClick={() => void downloadAssetFile(activeAsset)}
                    >
                      <Download className="mr-2 size-4" aria-hidden />
                      Download this image
                    </Button>
                  ) : null}
                </div>
              </div>
              <ExportUpsellCard
                projectId={projectId}
                eligible={photoroomUpsellEligible}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <StudioWhatsNextStrip
        projectId={projectId}
        open={whatsNextDialogOpen}
        onOpenChange={handleWhatsNextOpenChange}
        downloadStatus={whatsNextDownloadStatus}
        downloadKind={whatsNextDownloadKind}
        onConfirmImageDownload={
          whatsNextDownloadKind === "image"
            ? () => void executeWhatsNextImageDownload()
            : undefined
        }
      />
    </div>
  );
}

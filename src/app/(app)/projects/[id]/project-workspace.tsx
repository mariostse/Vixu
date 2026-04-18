"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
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
import { Progress } from "@/components/ui/progress";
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
  MarketingAngle,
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
};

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
    angles_json: unknown;
    selected_angle_ids: unknown;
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
  const [angles, setAngles] = useState<MarketingAngle[]>(
    (initialProject.angles_json as MarketingAngle[] | null) ?? [],
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    (initialProject.selected_angle_ids as string[] | null) ?? [],
  );
  const [gens, setGens] = useState(initialGenerations);
  const [assets, setAssets] = useState(initialAssets);
  const [templateId, setTemplateId] = useState<"clean" | "bold" | "luxury">(
    "clean",
  );
  const [exportIds, setExportIds] = useState<string[]>([]);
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
    });
  }, [activeGen, gens]);

  const activeAsset = useMemo(() => {
    if (!activeGen) return null;
    return assets.find((a) => a.generation_id === activeGen) ?? null;
  }, [activeGen, assets]);

  async function runScrape() {
    setBusy("scrape");
    try {
      const res = await apiPost<{ product: ProductJson }>("/api/scrape", {
        projectId,
      });
      setProduct(res.product);
      toast.success("Page scraped and product extracted");
      window.location.reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Scrape failed");
    } finally {
      setBusy(null);
    }
  }

  async function runAngles() {
    setBusy("angles");
    try {
      const res = await apiPost<{ angles: MarketingAngle[] }>("/api/angles", {
        projectId,
      });
      setAngles(res.angles);
      setSelectedIds(res.angles.map((a) => a.id));
      toast.success("Marketing angles generated");
      window.location.reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Angle generation failed");
    } finally {
      setBusy(null);
    }
  }

  async function runGenerate() {
    if (selectedIds.length === 0) {
      toast.error("Select at least one angle");
      return;
    }
    setBusy("gen");
    try {
      await apiPost("/api/generate", {
        projectId,
        angleIds: selectedIds,
        templateId,
      });
      toast.success("Visuals generated");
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
        angleCount: angles.length,
        generationCount: gens.length,
        assetCount: assets.length,
      }),
    [
      initialProject.status,
      product,
      angles.length,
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
          <Card className="border-[color:var(--color-border)] shadow-[var(--shadow-sm)]">
            <CardHeader>
              <CardTitle>1. Scrape & extract</CardTitle>
              <CardDescription>
                Fetch the product page and structure product facts.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button onClick={runScrape} disabled={busy === "scrape"}>
                {busy === "scrape" ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Run scrape & extract
              </Button>
              {initialProject.status === "scraping" ||
              initialProject.status === "extracting" ? (
                <Progress className="h-2 w-40" value={40} aria-label="Working" />
              ) : null}
            </CardContent>
          </Card>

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
                Extracted JSON (review before generating angles).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {product ? (
                <pre className="bg-muted max-h-80 overflow-auto rounded-md p-4 text-xs">
                  {JSON.stringify(product, null, 2)}
                </pre>
              ) : (
                <p className="text-muted-foreground text-sm">
                  No product data yet. Run scrape & extract.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Marketing angles</CardTitle>
              <CardDescription>
                Generate eight angles, then choose which to render.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button type="button" onClick={runAngles} disabled={!product || busy === "angles"}>
                {busy === "angles" ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Generate angles
              </Button>
              <div className="grid gap-3 sm:grid-cols-2">
                {angles.map((a) => (
                  <div
                    key={a.id}
                    className={cn(
                      "flex gap-3 rounded-[var(--radius-lg)] border p-3 transition-colors",
                      "border-[color:var(--color-border)] bg-[color:var(--color-surface-2)]",
                      selectedIds.includes(a.id) &&
                        "border-primary/40 bg-[color:var(--color-primary-highlight)]",
                    )}
                  >
                    <Checkbox
                      checked={selectedIds.includes(a.id)}
                      onCheckedChange={(c) => {
                        setSelectedIds((prev) =>
                          c
                            ? [...prev, a.id]
                            : prev.filter((x) => x !== a.id),
                        );
                      }}
                    />
                    <div>
                      <p className="text-sm font-medium">{a.name}</p>
                      <p className="text-muted-foreground text-xs">{a.hook}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>3. Generate visuals</CardTitle>
              <CardDescription>
                Composites hero imagery with overlays for each brief aspect.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-4">
              <div className="space-y-2">
                <Label>Template</Label>
                <Select
                  value={templateId}
                  onValueChange={(v) =>
                    setTemplateId(v as "clean" | "bold" | "luxury")
                  }
                >
                  <SelectTrigger className="w-48">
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
                onClick={runGenerate}
                disabled={busy === "gen" || selectedIds.length === 0}
              >
                {busy === "gen" ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Generate visuals
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assets</CardTitle>
              <CardDescription>
                Generated PNGs for each brief and aspect ratio.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {assets.map((asset) => {
                const gen = gens.find((g) => g.id === asset.generation_id);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    className={`text-left ${activeGen === asset.generation_id ? "ring-ring ring-2" : ""}`}
                    onClick={() => setActiveGen(asset.generation_id)}
                  >
                    <div className="relative aspect-square w-full overflow-hidden rounded-md border bg-muted">
                      {asset.file_url.startsWith("data:") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={asset.file_url}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : (
                        <Image
                          src={asset.file_url}
                          alt=""
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      )}
                    </div>
                    <p className="mt-2 text-xs font-medium">
                      {gen?.concept_name ?? asset.id}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {gen?.aspect_ratio} · {gen?.status}
                    </p>
                  </button>
                );
              })}
              {assets.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No assets yet. Generate visuals to populate this grid.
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
                        {p.asset?.file_url.startsWith("data:") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.asset.file_url}
                            alt=""
                            className="size-full object-cover"
                          />
                        ) : p.asset ? (
                          <Image
                            src={p.asset.file_url}
                            alt=""
                            fill
                            className="object-cover"
                            unoptimized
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
                  {activeAsset?.file_url.startsWith("data:") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeAsset.file_url}
                      alt="Preview"
                      className="size-full object-cover"
                    />
                  ) : activeAsset ? (
                    <Image
                      src={activeAsset.file_url}
                      alt="Preview"
                      fill
                      className="object-cover"
                      unoptimized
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
            <CardHeader>
              <CardTitle className="font-heading text-lg">Export assets</CardTitle>
              <CardDescription>
                Select assets and download a ZIP with manifest.json.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {assets.map((a) => (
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

import { notFound } from "next/navigation";
import { getProjectDetail } from "@/actions/project-detail";
import ExtractPhotoroomClient from "@/components/photoroom/ExtractPhotoroomClient";
import { resolveHeroPreviewUrl } from "@/lib/photoroom/resolve-hero-preview-url";

export default async function ExtractPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getProjectDetail(id);
  if (!data) notFound();

  const heroUrl = resolveHeroPreviewUrl(
    data.snapshot,
    data.project.source_url ?? null,
  );

  return (
    <ExtractPhotoroomClient
      projectId={id}
      heroImageUrl={heroUrl}
      productTitle={data.project.product_title || "Project"}
    />
  );
}

import { notFound } from "next/navigation";
import { getProjectDetail } from "@/actions/project-detail";
import { ProjectWorkspace } from "./project-workspace";

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tab =
    sp.tab === "studio" || sp.tab === "export" ? "studio" : "pipeline";

  const data = await getProjectDetail(id);
  if (!data) notFound();

  return (
    <ProjectWorkspace
      projectId={id}
      defaultTab={tab}
      initialProject={data.project}
      initialSnapshot={data.snapshot}
      initialGenerations={data.generations}
      initialAssets={data.assets}
    />
  );
}

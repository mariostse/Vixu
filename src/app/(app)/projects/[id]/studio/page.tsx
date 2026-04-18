import { redirect } from "next/navigation";

export default async function StudioRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/projects/${id}?tab=studio`);
}

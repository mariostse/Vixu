import { notFound } from "next/navigation";

const content: Record<string, string> = {
  "getting-started":
    "Configure .env.local with Supabase and optional FIRECRAWL_API_KEY, OPENAI_API_KEY, and FAL_KEY. Run SQL migrations in Supabase, then npm run dev.",
  pipeline:
    "Flow: scrape URL → extract product JSON → generate marketing angles → creative briefs → composite or generated images → export ZIP.",
};

export default async function DocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const body = content[slug];
  if (!body) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-semibold capitalize tracking-tight">
        {slug.replace(/-/g, " ")}
      </h1>
      <p className="text-muted-foreground mt-6 leading-relaxed">{body}</p>
    </div>
  );
}

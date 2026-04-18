import Link from "next/link";
import { listProjects } from "@/actions/projects";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

export default async function DashboardPage() {
  const projects = await listProjects();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-foreground text-xl font-medium tracking-tight">
            Projects
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Open a project to scrape, extract, and generate visuals.
          </p>
        </div>
        <Link
          href="/new"
          className={cn(buttonVariants(), "inline-flex gap-2")}
        >
          <Plus className="size-4" />
          New project
        </Link>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Create a project from a product URL to get started."
          action={{ label: "New project", href: "/new" }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`}>
              <Card className="h-full border-[color:var(--color-border)] shadow-[var(--shadow-sm)] transition-[box-shadow,border-color] duration-200 hover:border-primary/30 hover:shadow-[var(--shadow-md)]">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="line-clamp-2 text-base">
                      {p.product_title || p.source_url}
                    </CardTitle>
                    <Badge variant="secondary">{p.status}</Badge>
                  </div>
                  <CardDescription className="line-clamp-1 font-mono text-xs">
                    {p.source_url}
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-muted-foreground text-xs">
                  {new Date(p.created_at).toLocaleString()}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

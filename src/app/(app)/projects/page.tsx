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

export default async function ProjectsIndexPage() {
  const projects = await listProjects();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">All projects</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Same list as the dashboard — technical route <code className="text-xs">/projects</code>.
          </p>
        </div>
        <Link
          href="/projects/new"
          className={cn(buttonVariants(), "inline-flex gap-2")}
        >
          <Plus className="size-4" />
          New project
        </Link>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Create a project from a product URL."
          action={{ label: "New project", href: "/projects/new" }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`}>
              <Card className="hover:bg-muted/40 h-full transition-colors">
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

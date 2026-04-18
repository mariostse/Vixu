import Link from "next/link";
import { listProjects } from "@/actions/projects";
import { DeleteProjectButton } from "../projects/delete-project-button";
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
          <h1 className="font-heading text-foreground text-2xl font-semibold tracking-tight md:text-3xl">
            Projects
          </h1>
          <p className="text-muted-foreground mt-2 max-w-xl text-sm leading-relaxed">
            Open a project to scrape, extract, and generate visuals.
          </p>
        </div>
        <Link
          href="/new"
          className={cn(
            buttonVariants({ size: "lg" }),
            "inline-flex h-11 gap-2 rounded-full px-6 shadow-[var(--shadow-sm)]",
          )}
        >
          <Plus className="size-4" strokeWidth={2} />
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
            <Card
              key={p.id}
              className="flex h-full flex-col transition-[box-shadow,transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-foreground/12 hover:shadow-[var(--shadow-md)]"
            >
              <CardHeader className="pb-2">
                <div className="flex items-start gap-2">
                  <Link
                    href={`/projects/${p.id}`}
                    className="min-w-0 flex-1 space-y-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="line-clamp-2 text-base">
                        {p.product_title || p.source_url}
                      </CardTitle>
                      <Badge variant="secondary" className="shrink-0">
                        {p.status}
                      </Badge>
                    </div>
                    <CardDescription className="line-clamp-1 font-mono text-xs">
                      {p.source_url}
                    </CardDescription>
                  </Link>
                  <DeleteProjectButton
                    projectId={p.id}
                    projectLabel={p.product_title || p.source_url}
                  />
                </div>
              </CardHeader>
              <CardContent className="text-muted-foreground mt-auto text-xs">
                <Link
                  href={`/projects/${p.id}`}
                  className="hover:text-foreground underline-offset-2 hover:underline"
                >
                  {new Date(p.created_at).toLocaleString()}
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

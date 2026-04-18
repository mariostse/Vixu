"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link2, Check, Loader2, ArrowRight } from "lucide-react";
import {
  newProjectSchema,
  type NewProjectInput,
} from "@/lib/validators/project";
import { createProject } from "@/actions/projects";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function NewProjectForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const form = useForm<NewProjectInput>({
    resolver: zodResolver(newProjectSchema),
    defaultValues: {
      sourceUrl: "",
    },
    mode: "onChange",
  });

  const urlValue = form.watch("sourceUrl");

  const urlValid = useMemo(() => {
    const t = urlValue?.trim() ?? "";
    if (!t) return false;
    try {
      new URL(t);
      return /^https?:\/\//i.test(t);
    } catch {
      return false;
    }
  }, [urlValue]);

  async function onSubmit(values: NewProjectInput) {
    setPending(true);
    const res = await createProject(values);
    if ("error" in res && res.error) {
      setPending(false);
      const err = res.error as Record<string, string[] | undefined>;
      const msg =
        err._form?.[0] ||
        Object.values(err).flat().filter(Boolean)[0] ||
        "Could not create project";
      toast.error(String(msg));
      return;
    }
    if (!("projectId" in res) || !res.projectId) {
      setPending(false);
      toast.error("Could not create project");
      return;
    }

    const projectId = res.projectId;
    const scrapeRes = await fetch("/api/scrape", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ projectId }),
    });
    const scrapeJson = (await scrapeRes.json().catch(() => ({}))) as {
      error?: string;
    };

    setPending(false);

    if (!scrapeRes.ok) {
      toast.error(
        typeof scrapeJson.error === "string"
          ? scrapeJson.error
          : "Scrape failed — open the project to try again.",
      );
    } else {
      toast.success("Scrape and extract complete");
    }

    router.push(`/projects/${projectId}`);
  }

  return (
    <div className="bg-card border border-[color:var(--color-border)] shadow-[var(--shadow-lg)] rounded-[var(--radius-lg)] p-6 sm:p-8">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <FormField
            control={form.control}
            name="sourceUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-foreground">Product URL</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Link2
                      className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                      aria-hidden
                    />
                    <Input
                      className="border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] pl-10 pr-10"
                      placeholder="https://yourstore.com/products/..."
                      autoComplete="url"
                      {...field}
                    />
                    {urlValid ? (
                      <Check
                        className="text-[color:var(--color-success)] pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
                        aria-hidden
                      />
                    ) : null}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button
            type="submit"
            className="h-11 min-h-11 w-full gap-2 text-[14px]"
            disabled={pending || !urlValid}
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Working…
              </>
            ) : (
              <>
                Run scrape and extract images
                <ArrowRight className="size-4" aria-hidden />
              </>
            )}
          </Button>
        </form>
      </Form>
    </div>
  );
}

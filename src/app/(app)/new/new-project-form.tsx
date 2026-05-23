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
import { logEventClient } from "@/lib/analytics/log-event.client";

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

  const urlAnalysis = useMemo(() => {
    const t = urlValue?.trim() ?? "";
    if (!t) return { valid: false, isMarketplace: false, marketplaceName: null };
    
    let valid = false;
    let isMarketplace = false;
    let marketplaceName: string | null = null;
    
    try {
      const url = new URL(t);
      valid = /^https?:\/\//i.test(t);
      
      const host = url.hostname.toLowerCase();
      if (host.includes("ebay.")) {
        isMarketplace = true;
        marketplaceName = "eBay";
      } else if (host.includes("amazon.")) {
        isMarketplace = true;
        marketplaceName = "Amazon";
      } else if (host.includes("gumtree.")) {
        isMarketplace = true;
        marketplaceName = "Gumtree";
      } else if (host.includes("etsy.")) {
        isMarketplace = true;
        marketplaceName = "Etsy";
      } else if (host.includes("craigslist.")) {
        isMarketplace = true;
        marketplaceName = "Craigslist";
      } else if (host.includes("facebook.com") && url.pathname.includes("marketplace")) {
        isMarketplace = true;
        marketplaceName = "Facebook Marketplace";
      }
    } catch {
      valid = false;
    }
    
    return { valid, isMarketplace, marketplaceName };
  }, [urlValue]);

  const urlValid = urlAnalysis.valid;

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

    // Track URL paste event
    try {
      const url = new URL(values.sourceUrl);
      logEventClient("url_pasted", {
        url_host: url.hostname,
        is_marketplace: urlAnalysis.isMarketplace,
        marketplace_name: urlAnalysis.marketplaceName,
      });
    } catch {
      // Ignore tracking errors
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
                {urlAnalysis.isMarketplace && urlAnalysis.marketplaceName ? (
                  <p className="text-amber-600 dark:text-amber-500 mt-2 text-sm">
                    <strong>Note:</strong> {urlAnalysis.marketplaceName} may block automated
                    scraping. If the scrape fails, use the manual JSON input option on the
                    project page to add product data.
                  </p>
                ) : null}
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

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

const outputOptions: {
  id: NewProjectInput["outputTypes"][number];
  label: string;
}[] = [
  { id: "ads", label: "Ad Creatives" },
  { id: "social_posts", label: "Social Posts" },
  { id: "listings", label: "Listing Images" },
];

const platformOptions: {
  id: NewProjectInput["platforms"][number];
  label: string;
}[] = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "tiktok", label: "TikTok" },
  { id: "amazon", label: "Amazon" },
  { id: "shopify", label: "Shopify" },
  { id: "pinterest", label: "Pinterest" },
  { id: "google_display", label: "Google Display" },
];

const toneOptions: { value: NewProjectInput["brandTone"]; label: string }[] = [
  { value: "minimal", label: "Minimal" },
  { value: "premium", label: "Premium" },
  { value: "playful", label: "Playful" },
  { value: "bold", label: "Bold" },
  { value: "luxury", label: "Luxury" },
  { value: "clean", label: "Clean" },
];

function toggleInList<T extends string>(
  list: T[],
  id: T,
  checked: boolean,
): T[] {
  if (checked) return list.includes(id) ? list : [...list, id];
  return list.filter((x) => x !== id);
}

export function NewProjectForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const form = useForm<NewProjectInput>({
    resolver: zodResolver(newProjectSchema),
    defaultValues: {
      sourceUrl: "",
      outputTypes: ["ads"],
      platforms: ["instagram"],
      brandTone: "clean",
    },
    mode: "onChange",
  });

  const urlValue = form.watch("sourceUrl");
  const outputTypes = form.watch("outputTypes");
  const platforms = form.watch("platforms");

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

  const canSubmit =
    urlValid && (outputTypes?.length ?? 0) >= 1 && (platforms?.length ?? 0) >= 1;

  async function onSubmit(values: NewProjectInput) {
    setPending(true);
    const res = await createProject(values);
    setPending(false);
    if ("error" in res && res.error) {
      const err = res.error as Record<string, string[] | undefined>;
      const msg =
        err._form?.[0] ||
        Object.values(err).flat().filter(Boolean)[0] ||
        "Could not create project";
      toast.error(String(msg));
      return;
    }
    if ("projectId" in res && res.projectId) {
      toast.success("Project created — scraping your product page");
      router.push(`/projects/${res.projectId}`);
    }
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

          <FormField
            control={form.control}
            name="outputTypes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>What do you need?</FormLabel>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-labelledby="output-types-label"
                >
                  <span id="output-types-label" className="sr-only">
                    Output types
                  </span>
                  {outputOptions.map((opt) => {
                    const selected = field.value?.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          field.onChange(
                            toggleInList(
                              field.value ?? [],
                              opt.id,
                              !selected,
                            ),
                          )
                        }
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                          "border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] text-foreground",
                          selected &&
                            "border-transparent bg-primary text-primary-foreground",
                        )}
                        style={{
                          transitionDuration: "var(--transition-interactive)",
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="platforms"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Platforms</FormLabel>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-labelledby="platforms-label"
                >
                  <span id="platforms-label" className="sr-only">
                    Platforms
                  </span>
                  {platformOptions.map((opt) => {
                    const selected = field.value?.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          field.onChange(
                            toggleInList(
                              field.value ?? [],
                              opt.id,
                              !selected,
                            ),
                          )
                        }
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                          "border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] text-foreground",
                          selected &&
                            "border-transparent bg-primary text-primary-foreground",
                        )}
                        style={{
                          transitionDuration: "var(--transition-interactive)",
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="brandTone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Brand tone</FormLabel>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {toneOptions.map((opt) => {
                    const selected = field.value === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => field.onChange(opt.value)}
                        className={cn(
                          "rounded-[var(--radius-md)] border px-3 py-3 text-left text-sm transition-colors",
                          "border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] text-muted-foreground",
                          selected &&
                            "border-l-2 border-l-primary bg-[color:var(--color-primary-highlight)] pl-[10px] text-primary",
                        )}
                        style={{
                          transitionDuration: "var(--transition-interactive)",
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="space-y-2">
            <Label>Brand kit (optional)</Label>
            <Select disabled defaultValue="none">
              <SelectTrigger className="border-[color:var(--color-border)] bg-[color:var(--color-surface-2)]">
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-muted-foreground text-xs">
              <Link
                href="/settings/brand-kit"
                className="text-primary underline-offset-4 hover:underline"
              >
                + Create brand kit
              </Link>
            </p>
          </div>

          <Button
            type="submit"
            className="h-11 min-h-11 w-full gap-2 text-[14px]"
            disabled={pending || !canSubmit}
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Scraping product page…
              </>
            ) : (
              <>
                Generate visuals
                <ArrowRight className="size-4" aria-hidden />
              </>
            )}
          </Button>
        </form>
      </Form>
    </div>
  );
}

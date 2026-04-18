"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  newProjectSchema,
  type NewProjectInput,
} from "@/lib/validators/project";
import { createProject } from "@/actions/projects";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const outputOptions = [
  { id: "ads" as const, label: "Ads" },
  { id: "social_posts" as const, label: "Social posts" },
  { id: "listings" as const, label: "Listings" },
];

const platformOptions = [
  { id: "instagram" as const, label: "Instagram" },
  { id: "facebook" as const, label: "Facebook" },
  { id: "tiktok" as const, label: "TikTok" },
  { id: "amazon" as const, label: "Amazon" },
  { id: "shopify" as const, label: "Shopify" },
  { id: "pinterest" as const, label: "Pinterest" },
  { id: "google_display" as const, label: "Google Display" },
];

export function NewProjectForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const form = useForm<NewProjectInput>({
    resolver: zodResolver(newProjectSchema),
    defaultValues: {
      sourceUrl: "",
      outputTypes: ["ads", "listings"],
      platforms: ["instagram", "amazon"],
      brandTone: "clean",
    },
  });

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
      toast.success("Project created");
      router.push(`/projects/${res.projectId}`);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <FormField
          control={form.control}
          name="sourceUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Product URL</FormLabel>
              <FormControl>
                <Input
                  placeholder="https://example.com/products/..."
                  {...field}
                />
              </FormControl>
              <FormDescription>
                We will fetch this page to extract product facts and images.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="outputTypes"
          render={() => (
            <FormItem>
              <FormLabel>Output types</FormLabel>
              <div className="flex flex-col gap-3">
                {outputOptions.map((opt) => (
                  <FormField
                    key={opt.id}
                    control={form.control}
                    name="outputTypes"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center gap-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value?.includes(opt.id)}
                            onCheckedChange={(checked) => {
                              const next = checked
                                ? [...(field.value ?? []), opt.id]
                                : field.value?.filter((v) => v !== opt.id) ??
                                  [];
                              field.onChange(next);
                            }}
                          />
                        </FormControl>
                        <FormLabel className="font-normal">{opt.label}</FormLabel>
                      </FormItem>
                    )}
                  />
                ))}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="platforms"
          render={() => (
            <FormItem>
              <FormLabel>Platforms</FormLabel>
              <div className="grid gap-2 sm:grid-cols-2">
                {platformOptions.map((opt) => (
                  <FormField
                    key={opt.id}
                    control={form.control}
                    name="platforms"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center gap-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value?.includes(opt.id)}
                            onCheckedChange={(checked) => {
                              const next = checked
                                ? [...(field.value ?? []), opt.id]
                                : field.value?.filter((v) => v !== opt.id) ??
                                  [];
                              field.onChange(next);
                            }}
                          />
                        </FormControl>
                        <FormLabel className="font-normal">{opt.label}</FormLabel>
                      </FormItem>
                    )}
                  />
                ))}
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
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select tone" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="minimal">Minimal</SelectItem>
                  <SelectItem value="premium">Premium</SelectItem>
                  <SelectItem value="playful">Playful</SelectItem>
                  <SelectItem value="bold">Bold</SelectItem>
                  <SelectItem value="luxury">Luxury</SelectItem>
                  <SelectItem value="clean">Clean</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create project"}
        </Button>
      </form>
    </Form>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { brandKitSchema, type BrandKitInput } from "@/lib/validators/project";
import { updateBrandKit } from "@/actions/brand-kit";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export function BrandKitForm({
  initial,
}: {
  initial: {
    brand_name: string | null;
    primary_color: string | null;
    secondary_color: string | null;
    font_heading: string | null;
    font_body: string | null;
    logo_url: string | null;
    tone: string | null;
    notes: string | null;
  } | null;
}) {
  const [pending, setPending] = useState(false);

  const form = useForm<BrandKitInput>({
    resolver: zodResolver(brandKitSchema),
    defaultValues: {
      brandName: initial?.brand_name ?? "",
      primaryColor: initial?.primary_color ?? "",
      secondaryColor: initial?.secondary_color ?? "",
      fontHeading: initial?.font_heading ?? "",
      fontBody: initial?.font_body ?? "",
      logoUrl: initial?.logo_url ?? "",
      tone: (initial?.tone as BrandKitInput["tone"]) ?? "clean",
      notes: initial?.notes ?? "",
    },
  });

  useEffect(() => {
    form.reset({
      brandName: initial?.brand_name ?? "",
      primaryColor: initial?.primary_color ?? "",
      secondaryColor: initial?.secondary_color ?? "",
      fontHeading: initial?.font_heading ?? "",
      fontBody: initial?.font_body ?? "",
      logoUrl: initial?.logo_url ?? "",
      tone: (initial?.tone as BrandKitInput["tone"]) ?? "clean",
      notes: initial?.notes ?? "",
    });
  }, [initial, form]);

  async function onSubmit(values: BrandKitInput) {
    setPending(true);
    const res = await updateBrandKit(values);
    setPending(false);
    if ("error" in res && res.error) {
      const err = res.error as Record<string, string[] | undefined>;
      toast.error(err._form?.[0] || "Could not save");
      return;
    }
    toast.success("Brand kit saved");
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="brandName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Brand name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="primaryColor"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Primary color</FormLabel>
                <FormControl>
                  <Input placeholder="#0f172a" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="secondaryColor"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Secondary color</FormLabel>
                <FormControl>
                  <Input placeholder="#f8fafc" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="fontHeading"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Heading font</FormLabel>
                <FormControl>
                  <Input placeholder="Inter" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="fontBody"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Body font</FormLabel>
                <FormControl>
                  <Input placeholder="Inter" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="logoUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Logo URL</FormLabel>
              <FormControl>
                <Input placeholder="https://…" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="tone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Default tone</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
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
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notes</FormLabel>
              <FormControl>
                <Textarea rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save brand kit"}
        </Button>
      </form>
    </Form>
  );
}

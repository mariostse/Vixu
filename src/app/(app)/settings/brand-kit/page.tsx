import { getBrandKit } from "@/actions/brand-kit";
import { BrandKitForm } from "./brand-kit-form";

export default async function BrandKitPage() {
  const kit = await getBrandKit();

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Brand kit</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Defaults applied to new generations. Per-project tone still applies
          on the project page.
        </p>
      </div>
      <BrandKitForm initial={kit} />
    </div>
  );
}

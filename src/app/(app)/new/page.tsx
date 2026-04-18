import { NewProjectForm } from "./new-project-form";

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-[640px] space-y-8">
      <div className="text-center sm:text-left">
        <h1 className="font-heading text-foreground text-xl font-medium tracking-tight">
          Start from a product URL
        </h1>
        <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
          We&apos;ll scrape the page, extract the product data, and generate
          marketing visuals.
        </p>
      </div>
      <NewProjectForm />
    </div>
  );
}

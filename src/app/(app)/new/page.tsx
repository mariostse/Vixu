import { NewProjectForm } from "./new-project-form";

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-[640px] space-y-8">
      <div className="text-center sm:text-left">
        <h1 className="font-heading text-foreground text-xl font-medium tracking-tight">
          Start from a product URL
        </h1>
        <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
          Paste a product URL. We create the project, scrape and extract the
          listing, then take you to the workspace to generate visuals.
        </p>
      </div>
      <NewProjectForm />
    </div>
  );
}

import { NewProjectForm } from "./new-project-form";

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">New project</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Paste a product URL and choose how you want visuals formatted.
        </p>
      </div>
      <NewProjectForm />
    </div>
  );
}

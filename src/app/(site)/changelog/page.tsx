import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Changelog",
  description:
    "Product updates for Vixu, the free product URL to marketing visuals generator.",
  alternates: {
    canonical: "/changelog",
  },
};

export default function ChangelogPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Changelog</h1>
      <ul className="mt-8 space-y-4 text-sm">
        <li>
          <span className="text-muted-foreground font-mono">2026-04-18</span> —
          Technical spec alignment: Firecrawl scraper, extended schema, route map.
        </li>
        <li>
          <span className="text-muted-foreground font-mono">2026-04-17</span> —
          Initial Vixu MVP (scrape, product briefs, composite export).
        </li>
      </ul>
    </div>
  );
}

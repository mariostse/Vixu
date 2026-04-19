import Link from "next/link";

const pages = [
  { slug: "getting-started", title: "Getting started" },
  { slug: "pipeline", title: "Pipeline overview" },
];

export default function DocsIndexPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Documentation</h1>
      <ul className="mt-8 space-y-3">
        {pages.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/docs/${p.slug}`}
              className="text-link font-medium underline-offset-4 hover:underline"
            >
              {p.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

/**
 * Root admin layout: no auth shell here so `/admin/login` can render without
 * leaking protected UI. Auth + `AdminShell` live in `(protected)/layout.tsx`.
 */
export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

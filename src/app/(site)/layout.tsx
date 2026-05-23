import Link from "next/link";
// import { SessionTracker } from "@/components/analytics/SessionTracker";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-background flex min-h-screen flex-col">
      {/* <SessionTracker /> */}
      {children}
      <footer className="border-t border-border bg-muted/30 py-10 text-center text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-center gap-x-6 gap-y-2 px-4">
          <Link href="/pricing" className="hover:text-foreground">
            Free
          </Link>
          <Link href="/docs" className="hover:text-foreground">
            Docs
          </Link>
          <Link href="/changelog" className="hover:text-foreground">
            Changelog
          </Link>
          <Link href="/signup?intent=save" className="hover:text-foreground">
            Save your work
          </Link>
          <Link href="/login" className="hover:text-foreground">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  );
}

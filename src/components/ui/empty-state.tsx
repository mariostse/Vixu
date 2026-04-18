import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: { label: string; href: string };
}) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <div>
          <p className="font-medium">{title}</p>
          <p className="text-muted-foreground mt-1 max-w-sm text-sm">
            {description}
          </p>
        </div>
        {action ? (
          <Link href={action.href} className={cn(buttonVariants())}>
            {action.label}
          </Link>
        ) : null}
      </CardContent>
    </Card>
  );
}

import { Shapes } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2", className)}>
      <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Shapes className="size-5" aria-hidden />
      </span>
      <span className="text-lg font-bold tracking-tight">
        Pixel<span className="text-primary">Mart</span>
      </span>
    </Link>
  );
}

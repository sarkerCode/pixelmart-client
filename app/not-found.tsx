import Link from "next/link";
import { Compass } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
      <Compass className="size-10 text-primary" aria-hidden />
      <p className="mt-4 font-mono text-sm text-muted-foreground">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        The page you are looking for does not exist or may have moved.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className={cn(buttonVariants({ variant: "default" }))}>
          Go home
        </Link>
        <Link href="/explore" className={cn(buttonVariants({ variant: "outline" }))}>
          Explore products
        </Link>
      </div>
    </div>
  );
}

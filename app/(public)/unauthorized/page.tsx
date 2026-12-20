import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Unauthorized" };

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
      <ShieldAlert className="size-10 text-primary" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold tracking-tight">Unauthorized</h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        You do not have access to this page. Sign in with an account that has
        the right role, or head back home.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href="/login" className={cn(buttonVariants({ variant: "default" }))}>
          Sign in
        </Link>
        <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
          Go home
        </Link>
      </div>
    </div>
  );
}

"use client";

import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuthProfile } from "@/components/auth/auth-profile-provider";
import { signOut } from "@/lib/auth-client";
import type { ShellUserRole } from "@/components/layout/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function GuardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard" className="space-y-5">
      <Skeleton className="h-8 w-56 max-w-full" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export function BlockedScreen() {
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader className="items-center text-center">
        <ShieldAlert className="size-10 text-destructive" aria-hidden />
        <CardTitle className="pt-2 text-xl">Your account is blocked</CardTitle>
        <CardDescription>
          This account has been blocked by an administrator and cannot access
          the dashboard. Contact support if you believe this is a mistake.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap justify-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => void signOut().catch(() => undefined)}
        >
          Sign out
        </Button>
        <Link href="/" className={cn(buttonVariants({ variant: "default" }))}>
          Go home
        </Link>
      </CardContent>
    </Card>
  );
}

/**
 * Route-group guard for one dashboard role. While the session/profile is
 * pending it renders a skeleton — it NEVER redirects to login on refresh;
 * only a resolved unauthenticated state redirects (with `returnTo`), a
 * blocked profile gets the blocked screen, and a wrong role goes to
 * `/unauthorized`. Must be used inside `AuthProfileProvider` (the
 * dashboard layout provides it).
 */
export function RoleGuard({
  allowedRole,
  children,
}: {
  allowedRole: ShellUserRole;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, profile } = useAuthProfile();

  const isWrongRole = status === "ready" && profile !== null && profile.role !== allowedRole;

  useEffect(() => {
    if (status === "unauthenticated") {
      const returnTo = pathname && pathname !== "/login" ? `?returnTo=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${returnTo}`);
      return;
    }
    if (isWrongRole) {
      router.replace("/unauthorized");
    }
  }, [status, isWrongRole, pathname, router]);

  if (status === "pending" || status === "unauthenticated") {
    return <GuardSkeleton />;
  }
  if (status === "blocked") {
    return <BlockedScreen />;
  }
  if (status === "error") {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader className="items-center text-center">
          <ShieldAlert className="size-10 text-destructive" aria-hidden />
          <CardTitle className="pt-2 text-xl">Could not verify your session</CardTitle>
          <CardDescription>
            We could not confirm your access right now. Please try again in a
            moment.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Button type="button" onClick={() => router.refresh()}>
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }
  if (isWrongRole) {
    return <GuardSkeleton />;
  }
  return <>{children}</>;
}

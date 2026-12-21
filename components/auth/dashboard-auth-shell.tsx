"use client";

import { ShieldAlert } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuthProfile } from "@/components/auth/auth-profile-provider";
import { BlockedScreen, GuardSkeleton } from "@/components/auth/role-guard";
import { signOut } from "@/lib/auth-client";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function ShellSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard" className="flex min-h-svh">
      <aside className="hidden w-[264px] shrink-0 flex-col gap-3 border-r p-4 lg:flex">
        <Skeleton className="h-9 w-36" />
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full rounded-lg" />
        ))}
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <GuardSkeleton />
      </main>
    </div>
  );
}

/**
 * Authenticated dashboard frame: resolves the session/profile (via the
 * surrounding AuthProfileProvider), renders skeletons while pending,
 * redirects resolved guests to login (preserving the target), shows the
 * blocked screen for blocked accounts, and otherwise renders the shell
 * with the current DB profile. Per-role segment guards (RoleGuard) run
 * inside this frame.
 */
export function DashboardAuthShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, profile } = useAuthProfile();

  useEffect(() => {
    if (status !== "unauthenticated") return;
    const returnTo =
      pathname && pathname !== "/login"
        ? `?returnTo=${encodeURIComponent(pathname)}`
        : "";
    router.replace(`/login${returnTo}`);
  }, [status, pathname, router]);

  if (status === "pending" || status === "unauthenticated") {
    return <ShellSkeleton />;
  }

  if (status === "blocked") {
    return (
      <div className="flex min-h-svh items-center justify-center p-4">
        <BlockedScreen />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-svh items-center justify-center p-4">
        <Card className="w-full max-w-md">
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
      </div>
    );
  }

  return (
    <DashboardShell
      user={
        profile
          ? {
              name: profile.name,
              email: profile.email,
              image: profile.image,
              role: profile.role,
            }
          : undefined
      }
      onLogout={async () => {
        await signOut().catch(() => undefined);
        router.replace("/login");
      }}
    >
      {children}
    </DashboardShell>
  );
}

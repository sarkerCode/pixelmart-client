"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAuthProfile } from "@/components/auth/auth-profile-provider";
import { GuardSkeleton } from "@/components/auth/role-guard";
import { roleDashboardHref } from "@/components/layout/types";

/**
 * Bare `/dashboard` index (B3): the sidebar "Dashboard" nav item and any
 * legacy bookmarks land here instead of a 404. The surrounding
 * DashboardAuthShell only renders children once the current DB profile
 * is ready, so redirect straight to that role's overview; the guard
 * skeleton covers the brief redirect (never a login flash on refresh).
 */
export default function DashboardIndexPage() {
  const router = useRouter();
  const { status, profile } = useAuthProfile();
  const target =
    status === "ready" && profile ? roleDashboardHref[profile.role] : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  return <GuardSkeleton />;
}

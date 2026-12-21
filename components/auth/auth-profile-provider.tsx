"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

import { useSession } from "@/lib/auth-client";
import { apiGet, ApiError } from "@/lib/api";
import type { ApiSuccess, UserSummary } from "@/lib/types";

export type AuthProfileStatus =
  | "pending"
  | "unauthenticated"
  | "ready"
  | "blocked"
  | "error";

interface AuthProfileContextValue {
  status: AuthProfileStatus;
  profile: UserSummary | null;
  /** Re-runs the profile fetch (error-card retry). */
  retry: () => void;
}

const AuthProfileContext = createContext<AuthProfileContextValue>({
  status: "pending",
  profile: null,
  retry: () => undefined,
});

type FetchedProfile =
  | { userId: string; path: string; profile: UserSummary }
  | { userId: string; path: string; blocked: true }
  | { userId: string; path: string; error: true };

/**
 * Resolves the signed-in user's current DB profile (role/status from
 * `GET /api/users/me`, never the JWT/session snapshot). While the session
 * or profile is loading the status stays "pending" so guards can render
 * skeletons instead of redirecting (reload-safe, C8).
 */
export function AuthProfileProvider({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();
  const pathname = usePathname();
  const sessionUserId = session?.user?.id;
  const [fetched, setFetched] = useState<FetchedProfile | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (isPending || !sessionUserId) return;
    const path = pathname;
    let cancelled = false;
    void apiGet<ApiSuccess<UserSummary>>("/api/users/me").then(
      (res) => {
        if (!cancelled) setFetched({ userId: sessionUserId, path, profile: res.data });
      },
      (err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) {
          setFetched({ userId: sessionUserId, path, blocked: true });
        } else {
          setFetched({ userId: sessionUserId, path, error: true });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [isPending, sessionUserId, pathname, attempt]);

  const fetchedForRoute =
    fetched && fetched.userId === sessionUserId && fetched.path === pathname
      ? fetched
      : null;

  let value: AuthProfileContextValue;
  if (isPending || (sessionUserId && !fetchedForRoute)) {
    value = { status: "pending", profile: null, retry };
  } else if (!sessionUserId) {
    value = { status: "unauthenticated", profile: null, retry };
  } else if (fetchedForRoute && "blocked" in fetchedForRoute) {
    value = { status: "blocked", profile: null, retry };
  } else if (fetchedForRoute && "error" in fetchedForRoute) {
    value = { status: "error", profile: null, retry };
  } else if (fetchedForRoute && "profile" in fetchedForRoute) {
    value = { status: "ready", profile: fetchedForRoute.profile, retry };
  } else {
    value = { status: "pending", profile: null, retry };
  }

  return (
    <AuthProfileContext.Provider value={value}>
      {children}
    </AuthProfileContext.Provider>
  );
}

export function useAuthProfile(): AuthProfileContextValue {
  return useContext(AuthProfileContext);
}

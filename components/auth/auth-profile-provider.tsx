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
import { apiGet, ApiError, retryTransient } from "@/lib/api";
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
  | { userId: string; profile: UserSummary }
  | { userId: string; blocked: true }
  | { userId: string; error: true };

/**
 * Resolves the signed-in user's current DB profile (role/status from
 * `GET /api/users/me`, never the JWT/session snapshot). While the session
 * or the FIRST profile fetch for this user is loading the status stays
 * "pending" so guards can render skeletons instead of redirecting
 * (reload-safe, C8). The fetched profile is cached per user: navigating
 * between dashboard pages re-checks `/api/users/me` in the background
 * (pathname stays in the effect deps, so role/block changes still apply
 * on the next navigation) but keeps serving the cached profile meanwhile,
 * so the dashboard shell/sidebar stay mounted instead of flashing back
 * to the skeleton on every sidebar click.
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
    let cancelled = false;
    // Ride out 1–3s server/DB blips (cold instance, Atlas primary
    // election) with retries while staying "pending" (skeleton),
    // instead of flashing the "Could not verify your session" card
    // on the first transient failure. 403 (blocked) is not retried.
    void retryTransient(() => apiGet<ApiSuccess<UserSummary>>("/api/users/me")).then(
      (res) => {
        if (!cancelled) setFetched({ userId: sessionUserId, profile: res.data });
      },
      (err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) {
          setFetched({ userId: sessionUserId, blocked: true });
        } else {
          setFetched({ userId: sessionUserId, error: true });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [isPending, sessionUserId, pathname, attempt]);

  const fetchedForUser =
    fetched && fetched.userId === sessionUserId ? fetched : null;

  let value: AuthProfileContextValue;
  if (isPending || (sessionUserId && !fetchedForUser)) {
    value = { status: "pending", profile: null, retry };
  } else if (!sessionUserId) {
    value = { status: "unauthenticated", profile: null, retry };
  } else if (fetchedForUser && "blocked" in fetchedForUser) {
    value = { status: "blocked", profile: null, retry };
  } else if (fetchedForUser && "error" in fetchedForUser) {
    value = { status: "error", profile: null, retry };
  } else if (fetchedForUser && "profile" in fetchedForUser) {
    value = { status: "ready", profile: fetchedForUser.profile, retry };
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

"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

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
}

const AuthProfileContext = createContext<AuthProfileContextValue>({
  status: "pending",
  profile: null,
});

type FetchedProfile =
  | { userId: string; profile: UserSummary }
  | { userId: string; blocked: true }
  | { userId: string; error: true };

/**
 * Resolves the signed-in user's current DB profile (role/status from
 * `GET /api/users/me`, never the JWT/session snapshot). While the session
 * or profile is loading the status stays "pending" so guards can render
 * skeletons instead of redirecting (reload-safe, C8).
 */
export function AuthProfileProvider({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();
  const sessionUserId = session?.user?.id;
  const [fetched, setFetched] = useState<FetchedProfile | null>(null);

  useEffect(() => {
    if (isPending || !sessionUserId) return;
    let cancelled = false;
    void apiGet<ApiSuccess<UserSummary>>("/api/users/me").then(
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
  }, [isPending, sessionUserId]);

  let value: AuthProfileContextValue;
  if (isPending || (sessionUserId && (!fetched || fetched.userId !== sessionUserId))) {
    value = { status: "pending", profile: null };
  } else if (!sessionUserId) {
    value = { status: "unauthenticated", profile: null };
  } else if (fetched && "blocked" in fetched) {
    value = { status: "blocked", profile: null };
  } else if (fetched && "error" in fetched) {
    value = { status: "error", profile: null };
  } else if (fetched && "profile" in fetched) {
    value = { status: "ready", profile: fetched.profile };
  } else {
    value = { status: "pending", profile: null };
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

import { createAuthClient } from "better-auth/react";

/**
 * Browser auth client for the Next.js Better Auth handler (C5).
 * Minimal at C4 so `lib/api.ts` can source Bearer tokens from it; the JWT
 * plugin client config (token fetching for Express JWKS checks) is added
 * at C5 — `getToken` is resolved defensively in `lib/api.ts` until then.
 */
export const authClient = createAuthClient({});

export const { useSession, signIn, signOut, signUp } = authClient;

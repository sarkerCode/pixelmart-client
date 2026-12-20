import { createAuthClient } from "better-auth/react";
import { jwtClient } from "better-auth/client/plugins";

/**
 * Browser auth client for the Next.js Better Auth handler (C5).
 * The JWT client plugin mirrors the server `jwt()` plugin so session
 * JWTs can be fetched for Express API calls (see `lib/api.ts`, S6).
 * Google sign-in UI lands at C7 once OAuth keys are provided.
 */
export const authClient = createAuthClient({
  plugins: [jwtClient()],
});

export const { useSession, signIn, signOut, signUp } = authClient;

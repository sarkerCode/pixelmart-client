import { toNextJsHandler } from "better-auth/next-js";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { MongoClient } from "mongodb";

/**
 * Better Auth server instance (Next.js route handler at
 * `app/api/auth/[...all]`). Server-only: never import from client code —
 * browsers use `lib/auth-client.ts`. Secrets come from `.env.local`
 * (owner-provided locally; names in `.env.example`).
 *
 * The Mongo client + auth instance are cached on globalThis for
 * serverless reuse. The database is explicitly `pixelmartdb` (renamed
 * from the driver-default `test`, data copied over) so the client auth
 * collections and the server mirror models always share one named DB
 * regardless of whether the connection URI carries a path segment.
 *
 * Self-healing: on Vercel a long-lived warm instance can end up with a
 * CLOSED MongoClient topology (observed in production 2026-12-24:
 * `MongoTopologyClosedError` on sign-up, and Better Auth not retrying
 * index creation until restart). A closed driver client never recovers,
 * so `getAuthHandler` checks `hasBeenClosed` per request and rebuilds
 * the client + auth instance when needed instead of serving errors
 * from the dead topology forever.
 */
const globalForAuth = globalThis as typeof globalThis & {
  _pixelmartAuthCache?: {
    client: MongoClient;
    handler: ReturnType<typeof toNextJsHandler>;
  };
};

function buildAuth(client: MongoClient) {
  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  return betterAuth({
    secret: process.env.BETTER_AUTH_SECRET ?? "",
    baseURL: process.env.BETTER_AUTH_URL ?? undefined,
    database: mongodbAdapter(client.db("pixelmartdb")),
    emailAndPassword: {
      enabled: true,
      // Aligns with the C6 registration rule (≥6 chars + upper + lower);
      // Better Auth otherwise defaults to a minimum length of 8.
      minPasswordLength: 6,
    },
    // Google provider activates only when both OAuth env vars are set
    // (owner provides them at the C7 gate); the login UI lands with C7 too.
    ...(googleClientId && googleClientSecret
      ? {
          socialProviders: {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
            },
          },
        }
      : {}),
    user: {
      additionalFields: {
        // input:false — users can never self-assign role/status at sign-up;
        // only the server (S7 admin flows / S9 approval) changes them.
        role: {
          type: "string",
          required: false,
          defaultValue: "buyer",
          input: false,
        },
        status: {
          type: "string",
          required: false,
          defaultValue: "active",
          input: false,
        },
      },
    },
    plugins: [jwt()],
  });
}

/** Driver v7 internal flag set once `close()` has been called on the client. */
function clientIsClosed(client: MongoClient): boolean {
  const state = (
    client as unknown as { s?: { hasBeenClosed?: boolean } }
  ).s;
  return state?.hasBeenClosed ?? false;
}

/**
 * Cached Next.js auth handler, rebuilt transparently when the underlying
 * MongoClient has been closed (see header note). Used by
 * `app/api/auth/[...all]/route.ts` per request.
 */
export function getAuthHandler(): ReturnType<typeof toNextJsHandler> {
  const cached = globalForAuth._pixelmartAuthCache;
  if (cached && !clientIsClosed(cached.client)) {
    return cached.handler;
  }
  const client = new MongoClient(process.env.MONGODB_URI ?? "");
  const handler = toNextJsHandler(buildAuth(client).handler);
  globalForAuth._pixelmartAuthCache = { client, handler };
  return handler;
}

/**
 * Drops the cached client+handler so the next `getAuthHandler()` call
 * builds fresh ones. Used by the route's retry-once path: a request can
 * fail mid-connect (e.g. Atlas `ReplicaSetNoPrimary` / server-selection
 * timeout closes the topology *during* the request, after the pre-request
 * `hasBeenClosed` check already passed), so the failed response itself is
 * the signal to rebuild and retry once instead of surfacing a 500.
 */
export function resetAuthHandler(): void {
  delete globalForAuth._pixelmartAuthCache;
}

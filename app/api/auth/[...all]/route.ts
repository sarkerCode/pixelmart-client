import { getAuthHandler, resetAuthHandler } from "@/lib/auth";

type AuthHandler = ReturnType<typeof getAuthHandler>;

/**
 * Runs an auth request, and on a 5xx/throw retries exactly once with a
 * freshly built Mongo client. A request can fail *mid-connect* (Atlas
 * `ReplicaSetNoPrimary` / server-selection timeout closes the topology
 * during the operation, observed in production 2026-12-25): the
 * pre-request `hasBeenClosed` check in `getAuthHandler()` already
 * passed, so without this the user sees a 500 ("Invalid email or
 * password" / "Could not verify your session") for the first request
 * on that instance even though the next attempt succeeds. The request
 * is cloned up front so the retry can replay it; only 5xx/throw
 * retries — 4xx credential/validation errors are returned as-is.
 */
async function dispatchWithRetry(
  req: Request,
  send: (handler: AuthHandler, request: Request) => Promise<Response>,
): Promise<Response> {
  let retryRequest: Request;
  try {
    retryRequest = req.clone();
  } catch {
    return send(getAuthHandler(), req);
  }
  try {
    const response = await send(getAuthHandler(), req);
    if (response.status < 500) return response;
  } catch {
    // fall through to the single retry with a fresh client
  }
  resetAuthHandler();
  try {
    return await send(getAuthHandler(), retryRequest);
  } catch {
    return Response.json({ message: "Internal server error" }, { status: 500 });
  }
}

const PASSWORD_MESSAGE =
  "Password must be at least 6 characters and include an uppercase and a lowercase letter";

/**
 * Password-strength policy (assignment requirement) enforced on the API
 * itself, not only in the register form: Better Auth's server config sets
 * a minimum length, but the upper/lowercase rule must also reject direct
 * API sign-ups. Only email sign-up requests are inspected; malformed JSON
 * falls through so Better Auth produces its own validation error.
 *
 * The handler is resolved per request via `getAuthHandler()` so a cached
 * auth instance whose MongoClient topology was closed (observed on
 * Vercel warm instances) is transparently rebuilt instead of failing
 * every subsequent auth request.
 */
export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    if (url.pathname.endsWith("/sign-up/email")) {
      const body = (await req.clone().json()) as { password?: unknown };
      const password = body?.password;
      if (typeof password === "string") {
        const valid =
          password.length >= 6 && /[a-z]/.test(password) && /[A-Z]/.test(password);
        if (!valid) {
          return Response.json(
            { code: "PASSWORD_POLICY", message: PASSWORD_MESSAGE },
            { status: 400 },
          );
        }
      }
    }
  } catch {
    // Not JSON / unreadable body: let Better Auth handle the error.
  }
  return dispatchWithRetry(req, (handler, request) => handler.POST(request));
}

export async function GET(req: Request) {
  return dispatchWithRetry(req, (handler, request) => handler.GET(request));
}

import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";

const handler = toNextJsHandler(auth.handler);

const PASSWORD_MESSAGE =
  "Password must be at least 6 characters and include an uppercase and a lowercase letter";

/**
 * Password-strength policy (assignment requirement) enforced on the API
 * itself, not only in the register form: Better Auth's server config sets
 * a minimum length, but the upper/lowercase rule must also reject direct
 * API sign-ups. Only email sign-up requests are inspected; malformed JSON
 * falls through so Better Auth produces its own validation error.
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
  return handler.POST(req);
}

export const GET = handler.GET;

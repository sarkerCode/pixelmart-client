"use client";

import { Globe, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { signIn, signOut, useSession } from "@/lib/auth-client";
import { apiGet, ApiError, retryTransient } from "@/lib/api";
import { roleDashboardHref, type ShellUserRole } from "@/components/layout/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ApiSuccess, UserSummary } from "@/lib/types";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type FieldErrors = Partial<Record<"email" | "password", string>>;

/** Only same-site absolute paths are honored as post-login destinations. */
function sanitizeReturnTo(raw: string | string[] | null | undefined): string | null {
  const single = Array.isArray(raw) ? raw[0] : raw;
  if (!single) return null;
  let value = single.trim();
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }
  // Browsers strip control characters while parsing URLs, so "/\t/evil.com"
  // would resolve to protocol-relative "//evil.com": reject them outright.
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return null;
  }
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return null;
  }
  if (
    value === "/login" ||
    value.startsWith("/login?") ||
    value.startsWith("/login#") ||
    value === "/register"
  ) {
    return null;
  }
  return value;
}

export function LoginForm({
  returnToParam = null,
}: {
  returnToParam?: string | string[] | null;
}) {
  const router = useRouter();
  const returnTo = sanitizeReturnTo(returnToParam);

  const { data: session, isPending } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [verifyFailed, setVerifyFailed] = useState(false);
  const redirectAttemptedRef = useRef(false);

  type Destination =
    | { kind: "returnTo"; path: string }
    | { kind: "role"; role: ShellUserRole }
    | { kind: "blocked" }
    | { kind: "error" };

  const resolveDestination = useCallback(async (): Promise<Destination> => {
    // Bare "/dashboard" has a B3 index page that redirects by role;
    // fall through directly to the role dashboard to save that hop.
    if (returnTo && returnTo !== "/dashboard") return { kind: "returnTo", path: returnTo };
    try {
      // Current DB role from the server (never the JWT snapshot) decides
      // the dashboard; a blocked account is signed back out immediately.
      // Transient 1–3s server/DB blips (cold instance, Atlas election)
      // are retried inside retryTransient instead of surfacing as a
      // verification failure; a 403 (blocked) is never retried.
      const res = await retryTransient(() => apiGet<ApiSuccess<UserSummary>>("/api/users/me"));
      return { kind: "role", role: res.data.role as ShellUserRole };
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) return { kind: "blocked" };
      return { kind: "error" };
    }
  }, [returnTo]);

  const applyDestination = useCallback(
    async (destination: Destination) => {
      if (redirectAttemptedRef.current) return;
      redirectAttemptedRef.current = true;
      if (destination.kind === "returnTo") {
        router.replace(destination.path);
        return;
      }
      if (destination.kind === "role") {
        router.replace(roleDashboardHref[destination.role]);
        return;
      }
      redirectAttemptedRef.current = false;
      if (destination.kind === "blocked") {
        await signOut().catch(() => undefined);
        const message = "Your account is blocked. Contact support for help.";
        setFormError(message);
        toast.error(message);
      } else {
        const message = "Could not verify your session. Please try again.";
        setFormError(message);
        setVerifyFailed(true);
        toast.error(message);
      }
    },
    [router],
  );

  const redirectAfterAuth = useCallback(async () => {
    const destination = await resolveDestination();
    await applyDestination(destination);
  }, [resolveDestination, applyDestination]);

  // Already signed in (page reload or Google callback landing on /login):
  // resolve the destination instead of flashing the form.
  useEffect(() => {
    if (isPending || !session?.user) return;
    let cancelled = false;
    void resolveDestination().then(async (destination) => {
      if (cancelled) return;
      await applyDestination(destination);
    });
    return () => {
      cancelled = true;
    };
  }, [isPending, session, resolveDestination, applyDestination]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === "email" || field === "password") && !errors[field]) {
          errors[field] = issue.message;
        }
      }
      setFieldErrors(errors);
      toast.error("Please fix the highlighted fields");
      return;
    }

    setIsSubmitting(true);
    try {
      const attemptSignIn = () =>
        signIn.email({ email: parsed.data.email, password: parsed.data.password });
      // A 5xx/thrown sign-in here is a transient server/DB blip (cold
      // instance, Atlas primary election — the auth route also retries
      // once server-side), not a credential failure: retry once after a
      // short pause. Real wrong-password errors are 4xx and never retry.
      let outcome = await attemptSignIn().catch(async () => {
        await new Promise((resolve) => setTimeout(resolve, 800));
        return attemptSignIn();
      });
      const errorStatus = (outcome.error as { status?: unknown } | null)?.status;
      if (typeof errorStatus === "number" && errorStatus >= 500) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        outcome = await attemptSignIn();
      }
      const { error } = outcome;
      if (error) {
        const message = error.message ?? "Invalid email or password";
        setFormError(message);
        toast.error(message);
        return;
      }
      toast.success("Signed in");
      await redirectAfterAuth();
    } catch {
      const message = "Could not sign in. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function onGoogleSignIn() {
    setFormError(null);
    setIsGoogleLoading(true);
    const { error } = await signIn.social({
      provider: "google",
      // With no returnTo we land back here signed-in, and the session
      // effect above resolves the role dashboard (or blocked handling).
      callbackURL: returnTo ?? "/login",
    });
    if (error) {
      setIsGoogleLoading(false);
      const message = error.message ?? "Could not start Google sign-in";
      setFormError(message);
      toast.error(message);
    }
    // On success the browser redirects to Google; loading state persists.
  }

  if (isPending || (session?.user && !verifyFailed)) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-20">
        <Loader2 className="size-8 animate-spin text-primary" aria-hidden />
        <p className="mt-4 text-sm text-muted-foreground">
          Checking your session...
        </p>
      </div>
    );
  }

  // A signed-in session whose dashboard/returnTo resolution failed (API
  // unreachable, token rejected, ...): never leave the user on an endless
  // spinner with only a transient toast.
  if (verifyFailed && session?.user) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Could not verify your session</CardTitle>
            <CardDescription>
              We could not confirm your access right now. Please try again in a
              moment.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => {
                setVerifyFailed(false);
                void redirectAfterAuth();
              }}
            >
              Try again
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                await signOut().catch(() => undefined);
                setVerifyFailed(false);
              }}
            >
              Sign out
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const fieldProps = (field: keyof FieldErrors) => ({
    "aria-invalid": fieldErrors[field] ? (true as const) : undefined,
    "aria-describedby": fieldErrors[field] ? `${field}-error` : undefined,
  });

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>Sign in to your PixelMart account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={onGoogleSignIn}
            disabled={isGoogleLoading || isSubmitting}
          >
            {isGoogleLoading ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Globe aria-hidden />
            )}
            Continue with Google
          </Button>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or sign in with email
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {formError ? (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {formError}
              </p>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isSubmitting}
                {...fieldProps("email")}
              />
              {fieldErrors.email ? (
                <p id="email-error" className="text-sm text-destructive">{fieldErrors.email}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                {...fieldProps("password")}
              />
              {fieldErrors.password ? (
                <p id="password-error" className="text-sm text-destructive">{fieldErrors.password}</p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting || isGoogleLoading}>
              {isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {isSubmitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            New to PixelMart?{" "}
            <Link href="/register" className="font-medium text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

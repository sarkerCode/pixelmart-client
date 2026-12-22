"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, ShieldAlert, TriangleAlert, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  AuthProfileProvider,
  useAuthProfile,
} from "@/components/auth/auth-profile-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import { signOut } from "@/lib/auth-client";
import type { ApiSuccess, SellerApplication } from "@/lib/types";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8" aria-busy>
      <Skeleton className="h-9 w-56" />
      <Skeleton className="mt-6 h-72 w-full max-w-2xl" />
    </div>
  );
}

function Notice({
  icon,
  title,
  children,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
      {icon}
      <h1 className="mt-4 text-2xl font-bold tracking-tight">{title}</h1>
      <div className="mt-2 max-w-md text-muted-foreground">{children}</div>
      {action ? <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  );
}

function BecomeSellerContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status, profile, retry } = useAuthProfile();
  const redirectSent = useRef(false);

  const [storeName, setStoreName] = useState("");
  const [storeDescription, setStoreDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const prefilledFor = useRef<string | null>(null);

  // Guests → login with returnTo (single-flight, only once resolved).
  useEffect(() => {
    if (status === "unauthenticated" && !redirectSent.current) {
      redirectSent.current = true;
      router.replace(`/login?returnTo=${encodeURIComponent("/become-seller")}`);
    }
  }, [status, router]);

  const applicationQuery = useQuery({
    queryKey: ["my-seller-application"],
    enabled: status === "ready",
    queryFn: () =>
      apiGet<ApiSuccess<SellerApplication | null>>("/api/seller-applications/me"),
    retry: false,
  });

  const application = applicationQuery.data?.data ?? null;

  // Prefill the re-apply form from a rejected application (once per record).
  useEffect(() => {
    if (application && application.status === "rejected" && prefilledFor.current !== application.id) {
      prefilledFor.current = application.id;
      setStoreName(application.storeName);
      setStoreDescription(application.storeDescription);
    }
  }, [application]);

  if (status === "pending" || status === "unauthenticated") {
    return <PageSkeleton />;
  }

  if (status === "blocked") {
    return (
      <Notice
        icon={<ShieldAlert className="size-12 text-destructive" aria-hidden />}
        title="Account blocked"
        action={
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void signOut().then(() => router.replace("/login"));
            }}
          >
            Sign out
          </Button>
        }
      >
        Your account is blocked, so you can&apos;t apply to become a seller right now.
      </Notice>
    );
  }

  if (status === "error") {
    return (
      <Notice
        icon={<TriangleAlert className="size-12 text-destructive" aria-hidden />}
        title="Could not verify your session"
        action={
          <Button type="button" variant="outline" onClick={retry}>
            Try again
          </Button>
        }
      >
        We couldn&apos;t load your account right now. Please try again in a moment.
      </Notice>
    );
  }

  if (!profile) return <PageSkeleton />;

  if (profile.role === "admin") {
    return (
      <Notice
        icon={<ShieldAlert className="size-12 text-primary" aria-hidden />}
        title="Seller accounts are for creators"
        action={
          <Link href="/dashboard/admin" className={buttonVariants()}>
            Go to admin dashboard
          </Link>
        }
      >
        Your account is an administrator, so the seller application flow doesn&apos;t apply.
      </Notice>
    );
  }

  if (applicationQuery.isPending) {
    return <PageSkeleton />;
  }

  if (applicationQuery.isError) {
    return (
      <Notice
        icon={<TriangleAlert className="size-12 text-destructive" aria-hidden />}
        title="Could not load your application status"
        action={
          <Button type="button" variant="outline" onClick={() => void applicationQuery.refetch()}>
            Try again
          </Button>
        }
      >
        We couldn&apos;t load your seller application status right now.
      </Notice>
    );
  }

  if (profile.role === "seller" || application?.status === "approved") {
    return (
      <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
        <Card className="mx-auto max-w-2xl">
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <CheckCircle2 className="size-12 text-success" aria-hidden />
            <h1 className="mt-4 text-2xl font-bold tracking-tight">You&apos;re an approved seller</h1>
            <p className="mt-2 max-w-md text-muted-foreground">
              {application ? (
                <>
                  <span className="font-semibold text-foreground">{application.storeName}</span> is
                  approved and live on PixelMart.
                </>
              ) : (
                "Your seller account is active."
              )}
            </p>
            <Link href="/dashboard/seller" className={cn(buttonVariants({ size: "lg" }), "mt-6")}>
              Open seller dashboard
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (application?.status === "pending") {
    return (
      <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
        <Card className="mx-auto max-w-2xl">
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <Clock3 className="size-12 text-warning" aria-hidden />
            <h1 className="mt-4 text-2xl font-bold tracking-tight">Application under review</h1>
            <p className="mt-2 max-w-md text-muted-foreground">
              <span className="font-semibold text-foreground">{application.storeName}</span> was
              submitted on {dateFormatter.format(new Date(application.createdAt))} and is waiting
              for an admin review. We&apos;ll update this page as soon as there&apos;s a decision.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = storeName.trim();
    const description = storeDescription.trim();
    if (!name) {
      setFormError("Store name is required.");
      return;
    }
    if (name.length > 100) {
      setFormError("Store name is too long (100 characters max).");
      return;
    }
    if (!description) {
      setFormError("Store description is required.");
      return;
    }
    if (description.length > 1000) {
      setFormError("Store description is too long (1000 characters max).");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await apiPost<ApiSuccess<SellerApplication>>("/api/seller-applications", {
        storeName: name,
        storeDescription: description,
      });
      toast.success("Application submitted", { description: name });
      void queryClient.invalidateQueries({ queryKey: ["my-seller-application"] });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not submit your application. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight">Become a seller</h1>
        <p className="mt-2 text-muted-foreground">
          Sell your UI kits, icon packs, templates and fonts on PixelMart. You keep{" "}
          <span className="font-semibold text-foreground">90%</span> of every sale — we take a
          flat 10% commission. Tell us about your store and an admin will review your application.
        </p>

        {application?.status === "rejected" ? (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
          >
            <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
            <div>
              <p className="font-semibold">Your previous application was rejected</p>
              {application.reason ? (
                <p className="mt-0.5 text-muted-foreground">Admin note: {application.reason}</p>
              ) : null}
              <p className="mt-1 text-muted-foreground">
                You can update the details below and apply again.
              </p>
            </div>
          </div>
        ) : null}

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>{application?.status === "rejected" ? "Apply again" : "Seller application"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void onSubmit(e)} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="storeName">Store name</Label>
                <Input
                  id="storeName"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="e.g. PixelCraft Studio"
                  maxLength={100}
                  disabled={submitting}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="storeDescription">Store description</Label>
                <Textarea
                  id="storeDescription"
                  value={storeDescription}
                  onChange={(e) => setStoreDescription(e.target.value)}
                  placeholder="What do you create? UI kits, icons, templates… Who is it for?"
                  rows={5}
                  maxLength={1000}
                  disabled={submitting}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  {storeDescription.length}/1000 · We may contact you at{" "}
                  <span className="font-medium text-foreground">{profile.email}</span> about your
                  application.
                </p>
              </div>
              {formError ? (
                <p role="alert" className="text-sm text-destructive">
                  {formError}
                </p>
              ) : null}
              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? "Submitting…" : "Submit application"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function BecomeSeller() {
  return (
    <AuthProfileProvider>
      <BecomeSellerContent />
    </AuthProfileProvider>
  );
}

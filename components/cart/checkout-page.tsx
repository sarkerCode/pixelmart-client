"use client";

import { ShieldAlert, ShoppingCart, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  AuthProfileProvider,
  useAuthProfile,
} from "@/components/auth/auth-profile-provider";
import { roleDashboardHref } from "@/components/layout/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiPost, ApiError } from "@/lib/api";
import { signOut } from "@/lib/auth-client";
import { effectiveCartPrice, formatMoney, useCart } from "@/lib/cart";
import type { ApiSuccess, CheckoutSession, Order } from "@/lib/types";
import { cn } from "@/lib/utils";

function CheckoutSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8" aria-busy>
      <Skeleton className="h-9 w-44" />
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

function NoticeCard({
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

/**
 * Checkout (C14/C15, protected): resolves the DB profile first (reload-safe —
 * guests land on `/login?returnTo=/checkout` only once the session has
 * resolved), places the order through S13 (server-recomputed prices), then
 * creates an S14 Stripe Checkout Session and redirects to the hosted
 * payment page. Server revalidation errors are surfaced inline and the
 * cart is kept intact so the buyer can fix it; if the order was created
 * but the payment session failed, a retry-payment action is offered for
 * that same order instead of creating a duplicate.
 */
function CheckoutContent() {
  const router = useRouter();
  const { status, profile, retry } = useAuthProfile();
  const {
    items,
    hydrated,
    subtotal,
    discount,
    total,
    clearCart,
  } = useCart();
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [pendingPaymentOrderId, setPendingPaymentOrderId] = useState<string | null>(null);
  const redirectSent = useRef(false);

  // Guests → login with returnTo (single-flight; only after resolution).
  useEffect(() => {
    if (status === "unauthenticated" && !redirectSent.current) {
      redirectSent.current = true;
      router.replace(`/login?returnTo=${encodeURIComponent("/checkout")}`);
    }
  }, [status, router]);


  if (status === "pending" || status === "unauthenticated") {
    return <CheckoutSkeleton />;
  }

  if (status === "blocked") {
    return (
      <NoticeCard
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
        Your account is blocked, so checkout is unavailable. Please contact support if you think
        this is a mistake.
      </NoticeCard>
    );
  }

  if (status === "error") {
    return (
      <NoticeCard
        icon={<TriangleAlert className="size-12 text-destructive" aria-hidden />}
        title="Could not verify your session"
        action={
          <Button type="button" variant="outline" onClick={retry}>
            Try again
          </Button>
        }
      >
        We couldn&apos;t load your account right now. Please try again in a moment.
      </NoticeCard>
    );
  }

  if (!profile || profile.role !== "buyer") {
    return (
      <NoticeCard
        icon={<ShieldAlert className="size-12 text-primary" aria-hidden />}
        title="Checkout is for buyer accounts"
        action={
          profile ? (
            <Link href={roleDashboardHref[profile.role]} className={buttonVariants()}>
              Go to your dashboard
            </Link>
          ) : null
        }
      >
        Orders can only be placed from a buyer account.
      </NoticeCard>
    );
  }

  if (pendingPaymentOrderId) {
    return (
      <NoticeCard
        icon={<TriangleAlert className="size-12 text-warning" aria-hidden />}
        title="Payment is not complete yet"
        action={
          <>
            <Button type="button" disabled={placing} onClick={() => void onRetryPayment()}>
              {placing ? "Redirecting to secure payment…" : "Retry payment"}
            </Button>
            <Link href="/explore" className={buttonVariants({ variant: "outline" })}>
              Browse products
            </Link>
          </>
        }
      >
        Your order <span className="font-mono font-medium text-foreground">{pendingPaymentOrderId}</span>{" "}
        was created, but secure payment could not start. You can retry the payment for this same
        order — no duplicate order will be created.
        {orderError ? <span className="mt-2 block text-destructive">{orderError}</span> : null}
      </NoticeCard>
    );
  }

  if (!hydrated) return <CheckoutSkeleton />;

  if (items.length === 0) {
    return (
      <NoticeCard
        icon={<ShoppingCart className="size-12 text-muted-foreground" aria-hidden />}
        title="Your cart is empty"
        action={
          <Link href="/explore" className={buttonVariants()}>
            Browse products
          </Link>
        }
      >
        Add a product to your cart before checking out.
      </NoticeCard>
    );
  }

  async function redirectToStripe(orderId: string): Promise<void> {
    const res = await apiPost<ApiSuccess<CheckoutSession>>("/api/payments/checkout-session", {
      orderId,
    });
    window.location.href = res.data.url;
  }

  async function onRetryPayment() {
    if (!pendingPaymentOrderId) return;
    setPlacing(true);
    setOrderError(null);
    try {
      await redirectToStripe(pendingPaymentOrderId);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not start secure payment. Please try again.";
      setOrderError(message);
      toast.error(message);
    } finally {
      setPlacing(false);
    }
  }

  async function onPlaceOrder() {
    setPlacing(true);
    setOrderError(null);
    let createdOrderId: string | null = null;
    try {
      const res = await apiPost<ApiSuccess<Order>>("/api/orders", {
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      });
      createdOrderId = res.data.id;
      clearCart();
      toast.success("Order created", {
        description: `Order ${res.data.id} — redirecting to secure payment`,
      });
      await redirectToStripe(res.data.id);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not place your order. Please try again.";
      if (createdOrderId) {
        setPendingPaymentOrderId(createdOrderId);
      } else {
        setOrderError(message);
      }
      toast.error(message);
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight">Checkout</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Signed in as {profile.name ?? profile.email}
      </p>

      {orderError ? (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
          <div>
            <p className="font-semibold">We couldn&apos;t place your order</p>
            <p className="mt-0.5 text-muted-foreground">{orderError}</p>
            <p className="mt-1 text-muted-foreground">
              Your cart is unchanged — remove or fix the issue and try again.
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Your items</CardTitle>
          </CardHeader>
          <CardContent className="divide-y px-0 py-0">
            {items.map((item) => (
              <div key={item.productId} className="flex items-center gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/products/${item.productId}`}
                    className="line-clamp-1 font-medium hover:text-primary"
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {formatMoney(effectiveCartPrice(item))} Ã— {item.quantity}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">
                  {formatMoney(effectiveCartPrice(item) * item.quantity)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Order summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatMoney(subtotal)}</span>
            </div>
            {discount > 0 ? (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Discount</span>
                <span className="font-medium text-success tabular-nums">−{formatMoney(discount)}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between border-t pt-3 text-base font-bold">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(total)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              The server revalidates every price when the order is placed, and you&apos;ll be
              redirected to secure Stripe payment to complete it.
            </p>
            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={placing}
              onClick={() => void onPlaceOrder()}
            >
              {placing ? "Redirecting to secure payment…" : "Place order"}
            </Button>
            <Link
              href="/cart"
              className={cn(buttonVariants({ variant: "outline" }), "w-full")}
            >
              Back to cart
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function CheckoutPage() {
  return (
    <AuthProfileProvider>
      <CheckoutContent />
    </AuthProfileProvider>
  );
}

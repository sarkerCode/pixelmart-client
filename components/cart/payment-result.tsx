"use client";

import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { formatMoney } from "@/lib/cart";
import type { ApiSuccess, CheckoutSession, Order } from "@/lib/types";

export type PaymentResultKind = "success" | "cancelled" | "failed";

/**
 * Stripe result page (C15). The redirect back from Stripe proves nothing —
 * `session_id`/`orderId` query params are used only to locate the order.
 * Status comes solely from S13 `GET /api/orders/:id` (which reflects the
 * S14 webhook-verified payment state). While the order is still pending
 * we poll briefly, then show a graceful "confirming" state — the webhook
 * can lag the redirect by a few seconds.
 */
export function PaymentResult({
  kind,
  orderId,
}: {
  kind: PaymentResultKind;
  orderId: string | null;
}) {
  const { data: session, isPending } = useSession();
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const orderQuery = useQuery({
    queryKey: ["order", orderId],
    enabled: Boolean(orderId) && Boolean(session?.user),
    queryFn: () => apiGet<ApiSuccess<Order>>(`/api/orders/${orderId}`),
    refetchInterval: (query) =>
      query.state.data?.data?.paymentStatus === "pending" ? 3000 : false,
    retry: false,
  });

  const order = orderQuery.data?.data ?? null;
  const isPaid = order?.paymentStatus === "paid";
  const isPendingPayment = order?.paymentStatus === "pending";

  async function onRetryPayment() {
    if (!orderId) return;
    setRetrying(true);
    setRetryError(null);
    try {
      const res = await apiPost<ApiSuccess<CheckoutSession>>(
        "/api/payments/checkout-session",
        { orderId },
      );
      window.location.href = res.data.url;
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not start secure payment. Please try again.";
      setRetryError(message);
      toast.error(message);
    } finally {
      setRetrying(false);
    }
  }

  const shell = (children: React.ReactNode) => (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
      {children}
    </div>
  );

  if (!orderId) {
    return shell(
      <>
        <TriangleAlert className="size-12 text-warning" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Missing order reference</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          We couldn&apos;t tell which order this result belongs to. You can check your purchases
          or continue exploring.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/explore" className={buttonVariants()}>
            Continue exploring
          </Link>
        </div>
      </>,
    );
  }

  if (isPending || (session?.user && orderQuery.isPending)) {
    return (
      <div className="mx-auto w-full max-w-[1320px] px-4 py-20 sm:px-6 lg:px-8" aria-busy>
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <Skeleton className="size-12 rounded-full" />
          <Skeleton className="mt-4 h-8 w-56" />
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-6 h-40 w-full" />
        </div>
      </div>
    );
  }

  if (!session?.user) {
    return shell(
      <>
        <TriangleAlert className="size-12 text-warning" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Sign in to see your order</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          Sign in with the buyer account you paid with to view this order&apos;s confirmed status.
        </p>
        <div className="mt-6">
          <Link
            href={`/login?returnTo=${encodeURIComponent(`/checkout/${kind}?orderId=${orderId}`)}`}
            className={buttonVariants()}
          >
            Sign in
          </Link>
        </div>
      </>,
    );
  }

  if (orderQuery.isError || !order) {
    const message =
      orderQuery.error instanceof ApiError
        ? orderQuery.error.message
        : "Could not load this order right now.";
    return shell(
      <>
        <TriangleAlert className="size-12 text-destructive" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Could not load your order</h1>
        <p className="mt-2 max-w-md text-muted-foreground">{message}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button type="button" variant="outline" onClick={() => void orderQuery.refetch()}>
            <RefreshCw aria-hidden />
            Try again
          </Button>
          <Link href="/explore" className={buttonVariants({ variant: "ghost" })}>
            Continue exploring
          </Link>
        </div>
      </>,
    );
  }

  const orderCard = (
    <Card className="mt-6 w-full max-w-md text-left">
      <CardContent className="space-y-2 py-4 text-sm">
        {order.items.map((item) => (
          <div key={item.productId} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-muted-foreground">
              {item.product?.name ?? "Digital product"} × {item.quantity}
            </span>
            <span className="tabular-nums">{formatMoney(item.price * item.quantity)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t pt-2">
          <span className="text-muted-foreground">Subtotal</span>
          <span className="tabular-nums">{formatMoney(order.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Discount</span>
          <span className="tabular-nums">−{formatMoney(order.discount)}</span>
        </div>
        <div className="flex justify-between font-bold">
          <span>Total</span>
          <span className="tabular-nums">{formatMoney(order.total)}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Payment status: {order.paymentStatus} · Order status: {order.orderStatus}
        </p>
      </CardContent>
    </Card>
  );

  if (isPaid) {
    return shell(
      <>
        <CheckCircle2 className="size-12 text-success" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Payment confirmed</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          Thanks! Your payment for order{" "}
          <span className="font-mono font-medium text-foreground">{order.id}</span> is confirmed
          by the server. Your files are ready in your purchases.
        </p>
        {orderCard}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/dashboard/buyer/purchases" className={buttonVariants()}>
            View purchases
          </Link>
          <Link href="/explore" className={buttonVariants({ variant: "outline" })}>
            Continue exploring
          </Link>
        </div>
      </>,
    );
  }

  if (kind === "success" && isPendingPayment) {
    return shell(
      <>
        <Loader2 className="size-12 animate-spin text-primary" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Confirming your payment…</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          Stripe redirected you back, but we confirm payments from the server webhook — it can
          take a few seconds. This page checks again automatically.
        </p>
        {orderCard}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button type="button" variant="outline" onClick={() => void orderQuery.refetch()}>
            <RefreshCw aria-hidden />
            Check again
          </Button>
          <Link href="/dashboard/buyer/purchases" className={buttonVariants({ variant: "ghost" })}>
            View purchases
          </Link>
        </div>
      </>,
    );
  }

  // Cancelled/failed with server state still unpaid.
  return shell(
    <>
      <XCircle className="size-12 text-destructive" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold tracking-tight">
        {kind === "failed" || order.paymentStatus === "failed"
          ? "Payment failed"
          : "Payment cancelled"}
      </h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        No charge was completed for order{" "}
        <span className="font-mono font-medium text-foreground">{order.id}</span>. The order is
        still pending — you can retry the payment for the same order below. Files unlock only
        after a confirmed payment.
      </p>
      {retryError ? (
        <p role="alert" className="mt-3 max-w-md text-sm text-destructive">
          {retryError}
        </p>
      ) : null}
      {orderCard}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button type="button" disabled={retrying} onClick={() => void onRetryPayment()}>
          {retrying ? "Redirecting to secure payment…" : "Retry payment"}
        </Button>
        <Link href="/explore" className={buttonVariants({ variant: "outline" })}>
          Continue exploring
        </Link>
      </div>
    </>,
  );
}

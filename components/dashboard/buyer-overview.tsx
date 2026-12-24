"use client";

import { useQuery } from "@tanstack/react-query";
import { Download, ShoppingBag, Star, TriangleAlert, Wallet } from "lucide-react";
import Link from "next/link";

import { useAuthProfile } from "@/components/auth/auth-profile-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiGet, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/cart";
import type { ApiSuccess, BuyerStats } from "@/lib/types";
import { cn } from "@/lib/utils";

const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 px-5 py-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tabular-nums">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Buyer overview (C18): every number comes from the S16 buyer stats
 * aggregation (`GET /api/stats/buyer`) — no client-side stat math.
 * Rendered inside the C8 buyer role guard.
 */
export function BuyerOverview() {
  const { profile } = useAuthProfile();

  const statsQuery = useQuery({
    queryKey: ["buyer-stats"],
    queryFn: () => apiGet<ApiSuccess<BuyerStats>>("/api/stats/buyer"),
  });

  const stats = statsQuery.data?.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Buyer overview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Welcome back{profile?.name ? `, ${profile.name}` : ""} — here&apos;s your purchase
          activity at a glance.
        </p>
      </div>

      {statsQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[92px] w-full" />
          ))}
        </div>
      ) : statsQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load your overview</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {statsQuery.error instanceof ApiError
                ? statsQuery.error.message
                : "Something went wrong while loading your stats."}
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              onClick={() => void statsQuery.refetch()}
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={<ShoppingBag className="size-5" aria-hidden />}
              label="Total purchases"
              value={String(stats.purchases)}
            />
            <StatCard
              icon={<Wallet className="size-5" aria-hidden />}
              label="Total spent"
              value={formatMoney(stats.totalSpent)}
            />
            <StatCard
              icon={<Download className="size-5" aria-hidden />}
              label="Downloadable products"
              value={String(stats.downloadableCount)}
            />
            <StatCard
              icon={<Star className="size-5" aria-hidden />}
              label="Reviews written"
              value={String(stats.reviewCount)}
            />
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent purchases</CardTitle>
              <Link
                href="/dashboard/buyer/purchases"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                View all purchases
              </Link>
            </CardHeader>
            <CardContent className="px-0 py-0">
              {stats.recentPurchases.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <ShoppingBag className="mx-auto size-10 text-muted-foreground" aria-hidden />
                  <p className="mt-3 font-medium">No purchases yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    When you buy a product, it will show up here with its download ready.
                  </p>
                  <Link href="/explore" className={cn(buttonVariants(), "mt-4")}>
                    Browse products
                  </Link>
                </div>
              ) : (
                <ul className="divide-y">
                  {stats.recentPurchases.map((order) => (
                    <li key={order.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 font-medium">
                          {order.items
                            .map((item) => item.product?.name ?? "Digital product")
                            .join(", ")}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {dateFormatter.format(new Date(order.createdAt))} ·{" "}
                          <span className="font-mono">{order.id.slice(-8)}</span>
                        </p>
                      </div>
                      <Badge variant={order.paymentStatus === "paid" ? "default" : "secondary"}>
                        {order.paymentStatus}
                      </Badge>
                      <Badge variant="outline">{order.orderStatus}</Badge>
                      <p className="font-semibold tabular-nums">{formatMoney(order.total)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent downloads</CardTitle>
              <Link
                href="/dashboard/buyer/purchases"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Manage downloads
              </Link>
            </CardHeader>
            <CardContent className="px-0 py-0">
              {stats.recentDownloads.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <Download className="mx-auto size-10 text-muted-foreground" aria-hidden />
                  <p className="mt-3 font-medium">No downloads yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Paid products appear here and stay downloadable from your purchases.
                  </p>
                </div>
              ) : (
                <ul className="divide-y">
                  {stats.recentDownloads.map((download) => (
                    <li
                      key={`${download.orderId}-${download.productId}`}
                      className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 font-medium">
                          {download.productName ?? "Digital product"}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {dateFormatter.format(new Date(download.purchasedAt))}
                        </p>
                      </div>
                      {download.fileType ? (
                        <Badge variant="outline" className="uppercase">
                          {download.fileType}
                        </Badge>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

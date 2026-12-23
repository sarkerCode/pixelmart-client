"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  CircleDollarSign,
  ClipboardList,
  Package,
  Plus,
  Star,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useAuthProfile } from "@/components/auth/auth-profile-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiGet, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/cart";
import type { ApiSuccess, SellerStats } from "@/lib/types";
import { cn } from "@/lib/utils";

function StatCard({
  icon,
  label,
  value,
  subtext,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtext?: string;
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
          {subtext ? <p className="truncate text-xs text-muted-foreground">{subtext}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

const STATUS_ORDER = [
  { key: "approved", label: "Approved", variant: "default" as const },
  { key: "pending", label: "Pending review", variant: "secondary" as const },
  { key: "rejected", label: "Rejected", variant: "destructive" as const },
  { key: "archived", label: "Archived", variant: "outline" as const },
];

/**
 * Seller overview (C21): every number comes from the S16 seller
 * aggregation (`GET /api/stats/seller`) — status counts, paid-item sales
 * and gross, the 10%/90% split, weighted average rating, the zero-filled
 * 6-month series charted with Recharts, and best sellers by units.
 */
export function SellerOverview() {
  const { profile } = useAuthProfile();

  const statsQuery = useQuery({
    queryKey: ["seller-stats"],
    queryFn: () => apiGet<ApiSuccess<SellerStats>>("/api/stats/seller"),
  });

  const stats = statsQuery.data?.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Seller overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Welcome back{profile?.name ? `, ${profile.name}` : ""} — your sales and earnings at a
            glance.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/seller/products/add" className={buttonVariants({ size: "sm" })}>
            <Plus aria-hidden />
            Add product
          </Link>
          <Link
            href="/dashboard/seller/products"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ClipboardList aria-hidden />
            My products
          </Link>
        </div>
      </div>

      {statsQuery.isPending ? (
        <div className="space-y-4" aria-busy>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[92px] w-full" />
            ))}
          </div>
          <Skeleton className="h-80 w-full" />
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
            <Button type="button" variant="outline" className="mt-4" onClick={() => void statsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={<Package className="size-5" aria-hidden />}
              label="Products"
              value={String(stats.productsByStatus.total)}
              subtext={`${stats.productsByStatus.approved} approved · ${stats.productsByStatus.pending} pending`}
            />
            <StatCard
              icon={<BarChart3 className="size-5" aria-hidden />}
              label="Units sold"
              value={String(stats.totalSales)}
              subtext="across paid orders"
            />
            <StatCard
              icon={<CircleDollarSign className="size-5" aria-hidden />}
              label="Net earnings (90%, estimated)"
              value={formatMoney(stats.netEarnings)}
              subtext={`${formatMoney(stats.grossEarnings)} gross · ${formatMoney(stats.commission)} commission (10%)`}
            />
            <StatCard
              icon={<Star className="size-5" aria-hidden />}
              label="Average rating"
              value={stats.avgRating > 0 ? stats.avgRating.toFixed(1) : "—"}
              subtext="weighted by review count"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="size-5 text-primary" aria-hidden />
                Sales &amp; earnings — last 6 months
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={stats.monthlySales} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis
                      yAxisId="units"
                      orientation="left"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                      allowDecimals={false}
                    />
                    <YAxis
                      yAxisId="gross"
                      orientation="right"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                      tickFormatter={(value: number) => `$${value}`}
                    />
                    <Tooltip
                      formatter={(value, name) =>
                        name === "Gross earnings" ? formatMoney(Number(value)) : value
                      }
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        border: "1px solid var(--border)",
                        borderRadius: 10,
                        color: "var(--foreground)",
                        fontSize: 13,
                      }}
                    />
                    <Legend />
                    <Bar
                      yAxisId="units"
                      dataKey="units"
                      name="Units sold"
                      fill="var(--primary)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                    />
                    <Line
                      yAxisId="gross"
                      type="monotone"
                      dataKey="gross"
                      name="Gross earnings"
                      stroke="var(--color-mint, #65D8C0)"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Units (bars, left axis) and gross earnings (line, right axis) from paid orders,
                bucketed by payment date. Net earnings are 90% of gross after the 10% platform
                commission. Figures are estimates — payouts are settled manually outside
                PixelMart.
              </p>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Products by status</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {STATUS_ORDER.map(({ key, label, variant }) => (
                    <li key={key} className="flex items-center justify-between py-2.5">
                      <Badge variant={variant}>{label}</Badge>
                      <span className="font-semibold tabular-nums">
                        {stats.productsByStatus[key as keyof typeof stats.productsByStatus]}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                  {stats.productsByStatus.rejected > 0
                    ? "Rejected products show the admin's reason on the My Products page."
                    : "New edits go back to pending for review automatically."}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Best sellers</CardTitle>
              </CardHeader>
              <CardContent className="px-0 py-0">
                {stats.bestSellers.length === 0 ? (
                  <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                    No sales yet — your best sellers will appear here once paid orders come in.
                  </div>
                ) : (
                  <ul className="divide-y">
                    {stats.bestSellers.map((item, index) => (
                      <li key={item.productId} className="flex items-center gap-3 px-5 py-3">
                        <span className="w-5 shrink-0 text-center text-sm font-bold text-muted-foreground">
                          {index + 1}
                        </span>
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.name}
                            width={40}
                            height={40}
                            className="size-10 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-xs font-bold text-primary">
                            {item.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <Link
                          href={`/products/${item.productId}`}
                          className="min-w-0 flex-1 truncate font-medium hover:text-primary"
                        >
                          {item.name}
                        </Link>
                        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                          {item.units} sold
                        </span>
                        <span className="w-20 shrink-0 text-right font-semibold tabular-nums">
                          {formatMoney(item.revenue)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/seller/sales"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View sales
            </Link>
            <Link
              href="/dashboard/seller/earnings"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View earnings
            </Link>
            <Link
              href="/dashboard/seller/products"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Manage products
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}

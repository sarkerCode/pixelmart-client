"use client";

import { useQuery } from "@tanstack/react-query";
import {
  CircleDollarSign,
  Package,
  ShoppingCart,
  TriangleAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useAuthProfile } from "@/components/auth/auth-profile-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiGet, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/cart";
import type { AdminStats, ApiSuccess } from "@/lib/types";
import { cn } from "@/lib/utils";

const tooltipStyle = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--foreground)",
  fontSize: 13,
};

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

/**
 * Admin overview (C26): every number is the S16 admin aggregation
 * (`GET /api/stats/admin`) computed server-side with `$aggregate` — users
 * by role, products/pending, orders, webhook-verified revenue, zero-filled
 * monthly revenue/registration charts, and category distribution.
 */
export function AdminOverview() {
  const { profile } = useAuthProfile();

  const statsQuery = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => apiGet<ApiSuccess<AdminStats>>("/api/stats/admin"),
  });
  const stats = statsQuery.data?.data;
  const maxCategoryCount = Math.max(1, ...(stats?.categoryDistribution.map((c) => c.productCount) ?? [0]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Admin overview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Welcome back{profile?.name ? `, ${profile.name}` : ""} — the marketplace at a glance.
        </p>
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
            <p className="mt-3 font-semibold">Couldn&apos;t load the overview</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {statsQuery.error instanceof ApiError
                ? statsQuery.error.message
                : "Something went wrong while loading admin stats."}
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
              icon={<Users className="size-5" aria-hidden />}
              label="Users"
              value={String(stats.usersByRole.total)}
              subtext={`${stats.usersByRole.buyer} buyers · ${stats.usersByRole.seller} sellers · ${stats.usersByRole.admin} admins`}
            />
            <StatCard
              icon={<Package className="size-5" aria-hidden />}
              label="Products"
              value={String(stats.totalProducts)}
              subtext={`${stats.pendingProducts} pending review · ${stats.productsByStatus.approved ?? 0} approved`}
            />
            <StatCard
              icon={<ShoppingCart className="size-5" aria-hidden />}
              label="Orders"
              value={String(stats.totalOrders)}
              subtext="all statuses"
            />
            <StatCard
              icon={<CircleDollarSign className="size-5" aria-hidden />}
              label="Verified revenue"
              value={formatMoney(stats.verifiedRevenue)}
              subtext="from paid payments (webhook-verified)"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Monthly revenue</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.monthlyRevenue} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        fontSize={12}
                        tickFormatter={(value: number) => `$${value}`}
                      />
                      <Tooltip
                        formatter={(value) => formatMoney(Number(value))}
                        contentStyle={tooltipStyle}
                      />
                      <Bar
                        dataKey="revenue"
                        name="Revenue"
                        fill="var(--primary)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={40}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Paid payments only (validated by the Stripe webhook), last 6 months.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>New registrations</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.monthlyRegistrations}
                      margin={{ top: 8, right: 8, bottom: 0, left: -12 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        fontSize={12}
                        allowDecimals={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar
                        dataKey="count"
                        name="New users"
                        fill="var(--color-mint, #65D8C0)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={40}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Accounts created per month, last 6 months.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Monthly sales</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.monthlySales}
                      margin={{ top: 8, right: 8, bottom: 0, left: -12 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        fontSize={12}
                        allowDecimals={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />
                      <Bar
                        dataKey="orders"
                        name="Paid orders"
                        fill="var(--primary)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={24}
                      />
                      <Bar
                        dataKey="units"
                        name="Units sold"
                        fill="var(--color-mint, #65D8C0)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={24}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Paid orders and units per month, last 6 months.
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Products by category</CardTitle>
              <Link
                href="/dashboard/admin/products"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Moderate products
              </Link>
            </CardHeader>
            <CardContent>
              {stats.categoryDistribution.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No categories yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {stats.categoryDistribution.map((category) => (
                    <li key={category.categoryId}>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-medium">{category.name}</span>
                          {!category.isActive ? (
                            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
                              inactive
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {category.productCount}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${Math.round((category.productCount / maxCategoryCount) * 100)}%`,
                          }}
                        />
                      </div>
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

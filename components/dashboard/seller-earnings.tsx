"use client";

import { useQuery } from "@tanstack/react-query";
import { CircleDollarSign, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiGet, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/cart";
import type { ApiSuccess, SellerStats } from "@/lib/types";
import { cn } from "@/lib/utils";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Seller earnings (C24): lifetime gross, 10% commission and 90% net from
 * the S16 seller aggregation, plus the month-by-month earnings history
 * derived from its zero-filled paid-orders series (per-month net = 90% of
 * that month's gross).
 */
export function SellerEarnings() {
  const statsQuery = useQuery({
    queryKey: ["seller-stats"],
    queryFn: () => apiGet<ApiSuccess<SellerStats>>("/api/stats/seller"),
  });
  const stats = statsQuery.data?.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Earnings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your 90% share of every paid sale, after the flat 10% PixelMart commission.
          Figures are estimates — payouts are settled manually outside PixelMart (no
          automated withdrawals yet).
        </p>
      </div>

      {statsQuery.isPending ? (
        <div className="space-y-4" aria-busy>
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : statsQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load your earnings</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {statsQuery.error instanceof ApiError
                ? statsQuery.error.message
                : "Something went wrong while loading your earnings."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void statsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="px-5 py-4">
                <p className="text-sm text-muted-foreground">Gross earnings</p>
                <p className="text-2xl font-bold tabular-nums">{formatMoney(stats.grossEarnings)}</p>
                <p className="text-xs text-muted-foreground">{stats.totalSales} units sold</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="px-5 py-4">
                <p className="text-sm text-muted-foreground">Platform commission (10%)</p>
                <p className="text-2xl font-bold tabular-nums">{formatMoney(stats.commission)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-4 px-5 py-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <CircleDollarSign className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="text-sm text-muted-foreground">Net earnings (90%, estimated)</p>
                  <p className="text-2xl font-bold text-success tabular-nums">
                    {formatMoney(stats.netEarnings)}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Earnings history</CardTitle>
              <Link
                href="/dashboard/seller/sales"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                View sales
              </Link>
            </CardHeader>
            <CardContent className="px-0 py-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">Units</TableHead>
                      <TableHead className="text-right">Gross</TableHead>
                      <TableHead className="text-right">Commission</TableHead>
                      <TableHead className="text-right">Net earnings (est.)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...stats.monthlySales].reverse().map((month) => {
                      const commission = round2(month.gross * 0.1);
                      return (
                        <TableRow key={month.month}>
                          <TableCell className="font-medium">{month.label}</TableCell>
                          <TableCell className="text-right tabular-nums">{month.units}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatMoney(month.gross)}</TableCell>
                          <TableCell className="text-right text-muted-foreground tabular-nums">
                            −{formatMoney(commission)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {formatMoney(round2(month.gross - commission))}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <p className="px-5 py-3 text-xs text-muted-foreground">
                The last 6 months from paid orders (empty months show $0.00). Net per month is
                that month&apos;s gross minus the 10% commission. All figures are estimates
                pending manual payout settlement.
              </p>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

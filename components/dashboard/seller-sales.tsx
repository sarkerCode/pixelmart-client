"use client";

import { useQuery } from "@tanstack/react-query";
import { ReceiptText, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import type { ApiSuccess, SellerSalesPage } from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 15;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

/**
 * Seller sales (C24): paid order lines of this seller from
 * `GET /api/stats/seller/sales` with gross → 10% commission → 90% net per
 * row and totals from the same aggregation.
 */
export function SellerSales() {
  const [page, setPage] = useState(1);

  const salesQuery = useQuery({
    queryKey: ["seller-sales", page],
    queryFn: () =>
      apiGet<ApiSuccess<SellerSalesPage>>(`/api/stats/seller/sales?page=${page}&pageSize=${PAGE_SIZE}`),
  });

  const data = salesQuery.data?.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sales</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every paid order line of your products. PixelMart keeps 10% commission; you earn 90%.
          Figures are estimates — payouts are settled manually outside PixelMart.
        </p>
      </div>

      {data ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="px-5 py-4">
              <p className="text-sm text-muted-foreground">Gross sales</p>
              <p className="text-2xl font-bold tabular-nums">{formatMoney(data.totals.gross)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="px-5 py-4">
              <p className="text-sm text-muted-foreground">Commission (10%)</p>
              <p className="text-2xl font-bold tabular-nums">{formatMoney(data.totals.commission)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="px-5 py-4">
              <p className="text-sm text-muted-foreground">Net earnings (90%, estimated)</p>
              <p className="text-2xl font-bold tabular-nums text-success">{formatMoney(data.totals.net)}</p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {salesQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : salesQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load your sales</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {salesQuery.error instanceof ApiError
                ? salesQuery.error.message
                : "Something went wrong while loading your sales."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void salesQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : !data || data.sales.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <ReceiptText className="size-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-semibold">No sales yet</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Paid order lines for your products will appear here with the commission split.
            </p>
            <Link href="/dashboard/seller/products" className={cn(buttonVariants(), "mt-4")}>
              Manage products
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="px-0 py-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Gross</TableHead>
                      <TableHead className="text-right">Commission</TableHead>
                      <TableHead className="text-right">Net</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.sales.map((sale, index) => (
                      <TableRow key={`${sale.orderId}-${sale.productId}-${index}`}>
                        <TableCell className="font-mono text-sm">…{sale.orderId.slice(-8)}</TableCell>
                        <TableCell className="max-w-56">
                          <Link
                            href={`/products/${sale.productId}`}
                            className="line-clamp-1 hover:text-primary"
                          >
                            {sale.product?.name ?? "Digital product"}
                          </Link>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {dateFormatter.format(new Date(sale.date))}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{sale.quantity}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(sale.gross)}</TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          −{formatMoney(sale.commission)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatMoney(sale.net)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {data.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} lines)
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

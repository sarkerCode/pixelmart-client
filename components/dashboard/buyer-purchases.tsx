"use client";

import { useQuery } from "@tanstack/react-query";
import { Download, Eye, ShoppingBag, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiGet, ApiError, downloadAuthenticatedFile } from "@/lib/api";
import { formatMoney } from "@/lib/cart";
import type { ApiSuccess, Order } from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

interface OrdersPage {
  orders: Order[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

function paymentBadge(status: Order["paymentStatus"]) {
  return (
    <Badge variant={status === "paid" ? "default" : status === "failed" ? "destructive" : "secondary"}>
      {status}
    </Badge>
  );
}

function orderStatusBadge(status: Order["orderStatus"]) {
  return (
    <Badge variant={status === "completed" ? "default" : status === "cancelled" ? "destructive" : "outline"}>
      {status}
    </Badge>
  );
}

async function downloadItem(productId: string, productName: string) {
  try {
    await downloadAuthenticatedFile(`/api/downloads/${productId}`, productName);
    toast.success("Download started", { description: productName });
  } catch (err) {
    toast.error(err instanceof ApiError ? err.message : "Download failed. Please try again.");
  }
}

/**
 * Buyer purchases (C19): paginated order table from S13, a detail dialog
 * with the full transaction picture (items, totals, statuses, paid-at,
 * gateway transaction id), and per-item downloads for paid orders via
 * the S15 server-streamed endpoint (Bearer-authed object URL — the
 * private Blob URL/token never reaches the browser).
 */
export function BuyerPurchases() {
  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const ordersQuery = useQuery({
    queryKey: ["my-orders", page],
    queryFn: () => apiGet<ApiSuccess<OrdersPage>>(`/api/orders?page=${page}&pageSize=${PAGE_SIZE}`),
  });

  const detailQuery = useQuery({
    queryKey: ["my-order", selectedOrderId],
    enabled: Boolean(selectedOrderId),
    queryFn: () => apiGet<ApiSuccess<Order>>(`/api/orders/${selectedOrderId}`),
    retry: false,
  });

  const orders = ordersQuery.data?.data?.orders ?? [];
  const pagination = ordersQuery.data?.data?.pagination;
  const detail = detailQuery.data?.data ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My purchases</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your orders, payment details, and downloads for paid items.
        </p>
      </div>

      {ordersQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : ordersQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load your purchases</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {ordersQuery.error instanceof ApiError
                ? ordersQuery.error.message
                : "Something went wrong while loading your orders."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void ordersQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <ShoppingBag className="size-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-semibold">No purchases yet</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Products you buy will appear here with secure downloads once payment is confirmed.
            </p>
            <Link href="/explore" className={cn(buttonVariants(), "mt-4")}>
              Browse products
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
                      <TableHead>Products</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell>
                          <div className="font-mono text-sm">…{order.id.slice(-8)}</div>
                          <div className="text-xs text-muted-foreground">
                            {dateFormatter.format(new Date(order.createdAt))}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-56">
                          <span className="line-clamp-2">
                            {order.items.map((item) => item.product?.name ?? "Digital product").join(", ")}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatMoney(order.total)}
                        </TableCell>
                        <TableCell>{paymentBadge(order.paymentStatus)}</TableCell>
                        <TableCell>{orderStatusBadge(order.orderStatus)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedOrderId(order.id)}
                          >
                            <Eye aria-hidden />
                            Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {pagination && pagination.totalPages > 1 ? (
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
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} orders)
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={Boolean(selectedOrderId)}
        onOpenChange={(open) => {
          if (!open) setSelectedOrderId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Order details</DialogTitle>
            <DialogDescription>
              {selectedOrderId ? (
                <>
                  Order <span className="font-mono">{selectedOrderId}</span>
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          {detailQuery.isPending && selectedOrderId ? (
            <div className="space-y-3 py-2" aria-busy>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <div className="py-6 text-center">
              <p className="text-sm text-destructive">
                {detailQuery.error instanceof ApiError
                  ? detailQuery.error.message
                  : "Could not load this order."}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void detailQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : detail ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {paymentBadge(detail.paymentStatus)}
                {orderStatusBadge(detail.orderStatus)}
                <span className="text-muted-foreground">
                  Placed {dateFormatter.format(new Date(detail.createdAt))}
                  {detail.paidAt
                    ? ` · Paid ${dateFormatter.format(new Date(detail.paidAt))}`
                    : ""}
                </span>
              </div>

              <div className="divide-y rounded-xl border">
                {detail.items.map((item) => (
                  <div key={item.productId} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/products/${item.productId}`}
                        className="line-clamp-1 font-medium hover:text-primary"
                      >
                        {item.product?.name ?? "Digital product"}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {formatMoney(item.price)} × {item.quantity}
                        {item.product?.fileType ? ` · ${item.product.fileType.toUpperCase()}` : ""}
                      </p>
                    </div>
                    <p className="font-semibold tabular-nums">
                      {formatMoney(item.price * item.quantity)}
                    </p>
                    {detail.paymentStatus === "paid" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void downloadItem(item.productId, item.product?.name ?? "download")
                        }
                      >
                        <Download aria-hidden />
                        Download
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">{formatMoney(detail.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Discount</span>
                  <span className="tabular-nums">−{formatMoney(detail.discount)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 text-base font-bold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatMoney(detail.total)}</span>
                </div>
                {detail.transactionId ? (
                  <div className="flex flex-wrap justify-between gap-2 pt-1">
                    <span className="text-muted-foreground">Transaction ID</span>
                    <span className="font-mono text-xs break-all">{detail.transactionId}</span>
                  </div>
                ) : null}
                {detail.paymentStatus !== "paid" ? (
                  <p className="pt-1 text-xs text-muted-foreground">
                    Downloads unlock after payment is confirmed by the server webhook.
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

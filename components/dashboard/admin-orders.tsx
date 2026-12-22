"use client";

import { useQuery } from "@tanstack/react-query";
import { Eye, Search, ShoppingCart, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import type { AdminOrder, AdminOrdersPage, ApiSuccess, Order } from "@/lib/types";

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});
const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "pending", label: "Payment pending" },
  { value: "paid", label: "Payment paid" },
  { value: "failed", label: "Payment failed" },
  { value: "completed", label: "Order completed" },
  { value: "cancelled", label: "Order cancelled" },
];

function paymentBadge(status: Order["paymentStatus"]) {
  return (
    <Badge variant={status === "paid" ? "default" : status === "failed" ? "destructive" : "secondary"}>
      {status}
    </Badge>
  );
}

function orderBadge(status: Order["orderStatus"]) {
  return (
    <Badge variant={status === "completed" ? "default" : status === "cancelled" ? "destructive" : "outline"}>
      {status}
    </Badge>
  );
}

/**
 * Admin orders (C28, read-only): search by order id or buyer email/name,
 * filter by payment/order status, paginated table, and a detail dialog.
 * There is deliberately NO mark-paid action anywhere in this UI — only
 * the verified Stripe webhook can change payment state.
 */
export function AdminOrders() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (status) query.set("status", status);
  if (search) query.set("search", search);

  const ordersQuery = useQuery({
    queryKey: ["admin-orders", page, status, search],
    queryFn: () => apiGet<ApiSuccess<AdminOrdersPage>>(`/api/orders/admin?${query.toString()}`),
  });
  const detailQuery = useQuery({
    queryKey: ["admin-order", selectedId],
    enabled: Boolean(selectedId),
    queryFn: () => apiGet<ApiSuccess<AdminOrder>>(`/api/orders/admin/${selectedId}`),
    retry: false,
  });

  const orders = ordersQuery.data?.data?.orders ?? [];
  const pagination = ordersQuery.data?.data?.pagination;
  const detail = detailQuery.data?.data ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Read-only order monitor. Payment state changes only through the verified Stripe
          webhook.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <label htmlFor="adminOrderStatus" className="mb-1.5 block text-sm font-medium">
            Status
          </label>
          <select
            id="adminOrderStatus"
            className={selectClass}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <form
          role="search"
          className="flex flex-1 gap-2 sm:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchDraft.trim());
          }}
        >
          <Input
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder="Order ID or buyer email"
            aria-label="Search orders"
          />
          <Button type="submit" variant="outline">
            <Search aria-hidden />
            Search
          </Button>
          {search ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearchDraft("");
                setSearch("");
                setPage(1);
              }}
            >
              Clear
            </Button>
          ) : null}
        </form>
      </div>

      {ordersQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : ordersQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load orders</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {ordersQuery.error instanceof ApiError
                ? ordersQuery.error.message
                : "Something went wrong while loading orders."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void ordersQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <ShoppingCart className="size-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-semibold">No orders match these filters</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another search term or status.
            </p>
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
                      <TableHead>Buyer</TableHead>
                      <TableHead>Items</TableHead>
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
                        <TableCell className="max-w-48">
                          <div className="truncate">{order.buyer?.name ?? "Unknown buyer"}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {order.buyer?.email ?? order.buyerId}
                          </div>
                        </TableCell>
                        <TableCell>{order.items.length}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatMoney(order.total)}
                        </TableCell>
                        <TableCell>{paymentBadge(order.paymentStatus)}</TableCell>
                        <TableCell>{orderBadge(order.orderStatus)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedId(order.id)}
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
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} orders)
              </span>
              <Button type="button" variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}>
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={Boolean(selectedId)}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Order details</DialogTitle>
            <DialogDescription>
              {selectedId ? (
                <>
                  Order <span className="font-mono">{selectedId}</span>
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          {detailQuery.isPending && selectedId ? (
            <div className="space-y-3 py-2" aria-busy>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <p className="py-4 text-sm text-destructive">
              {detailQuery.error instanceof ApiError
                ? detailQuery.error.message
                : "Could not load this order."}
            </p>
          ) : detail ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {paymentBadge(detail.paymentStatus)}
                {orderBadge(detail.orderStatus)}
                <span className="text-muted-foreground">
                  {detail.buyer ? `${detail.buyer.name} · ${detail.buyer.email}` : detail.buyerId}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <span>Placed {dateTimeFormatter.format(new Date(detail.createdAt))}</span>
                {detail.paidAt ? (
                  <span>Paid {dateTimeFormatter.format(new Date(detail.paidAt))}</span>
                ) : null}
                {detail.transactionId ? (
                  <span>
                    Transaction <span className="font-mono text-xs">{detail.transactionId}</span>
                  </span>
                ) : null}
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
                        Seller <span className="font-mono">{item.sellerId.slice(-6)}</span> ·{" "}
                        {formatMoney(item.price)} × {item.quantity}
                      </p>
                    </div>
                    <p className="font-semibold tabular-nums">
                      {formatMoney(item.price * item.quantity)}
                    </p>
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
              </div>

              <p className="rounded-lg bg-secondary px-3 py-2 text-xs text-muted-foreground">
                Payment state is webhook-verified and cannot be changed from the dashboard.
              </p>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

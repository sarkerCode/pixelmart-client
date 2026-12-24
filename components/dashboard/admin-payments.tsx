"use client";

import { useQuery } from "@tanstack/react-query";
import { CreditCard, Search, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import type { AdminPaymentsPage, ApiSuccess, PaymentStatus } from "@/lib/types";

const PAGE_SIZE = 10;
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});
const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

function statusBadge(status: PaymentStatus) {
  return (
    <Badge variant={status === "paid" ? "default" : status === "failed" ? "destructive" : "secondary"}>
      {status}
    </Badge>
  );
}

/**
 * Admin payments (C29, read-only): the safe payment ledger from
 * `GET /api/payments/admin` (transaction id, gateway, amount, status,
 * validation time, minimal order summary) with transaction search and
 * status filter. No secrets, keys, or session internals are ever shown.
 */
export function AdminPayments() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");

  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (status) query.set("status", status);
  if (search) query.set("search", search);

  const paymentsQuery = useQuery({
    queryKey: ["admin-payments", page, status, search],
    queryFn: () => apiGet<ApiSuccess<AdminPaymentsPage>>(`/api/payments/admin?${query.toString()}`),
  });
  const payments = paymentsQuery.data?.data?.payments ?? [];
  const pagination = paymentsQuery.data?.data?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Read-only payment ledger. Status changes only through the verified Stripe webhook.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <label htmlFor="adminPaymentStatus" className="mb-1.5 block text-sm font-medium">
            Status
          </label>
          <select
            id="adminPaymentStatus"
            className={selectClass}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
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
            placeholder="Search transaction ID"
            aria-label="Search payments by transaction ID"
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

      {paymentsQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : paymentsQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load payments</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {paymentsQuery.error instanceof ApiError
                ? paymentsQuery.error.message
                : "Something went wrong while loading payments."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void paymentsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : payments.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <CreditCard className="size-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-semibold">No payments match these filters</p>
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
                      <TableHead>Transaction</TableHead>
                      <TableHead>Order</TableHead>
                      <TableHead>Buyer</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Validated</TableHead>
                      <TableHead>Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell className="max-w-64">
                          <span className="block truncate font-mono text-sm" title={payment.transactionId}>
                            {payment.transactionId}
                          </span>
                          <span className="text-xs text-muted-foreground capitalize">
                            {payment.gateway}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="block font-mono text-sm">…{payment.orderId.slice(-8)}</span>
                          {payment.order ? (
                            <span className="text-xs text-muted-foreground">
                              {payment.order.paymentStatus} · {formatMoney(payment.order.total)}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell className="max-w-52">
                          <span className="block truncate font-medium">
                            {payment.order?.buyer?.name ?? "Unknown buyer"}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {payment.order?.buyer?.email ?? payment.order?.buyerId ?? "—"}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatMoney(payment.amount)}
                        </TableCell>
                        <TableCell>{statusBadge(payment.status)}</TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {payment.validatedAt
                            ? dateTimeFormatter.format(new Date(payment.validatedAt))
                            : "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {dateTimeFormatter.format(new Date(payment.createdAt))}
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
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} payments)
              </span>
              <Button type="button" variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}>
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

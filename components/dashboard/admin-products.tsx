"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  CheckCircle2,
  RotateCcw,
  Search,
  Trash2,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPatch, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/cart";
import type {
  AdminProductsPage,
  ApiSuccess,
  CategorySummary,
  ProductStatus,
  SellerProduct,
} from "@/lib/types";

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

const STATUSES: ProductStatus[] = ["pending", "approved", "rejected", "archived"];

const STATUS_VARIANTS: Record<
  ProductStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  approved: { label: "Approved", variant: "default" },
  pending: { label: "Pending", variant: "secondary" },
  rejected: { label: "Rejected", variant: "destructive" },
  archived: { label: "Archived", variant: "outline" },
};

type DialogState =
  | { kind: "reject"; product: SellerProduct }
  | { kind: "delete"; product: SellerProduct }
  | null;

/**
 * Admin product moderation (C28): every status with filters (S11),
 * approve, reject-with-reason (stored for the seller), archive,
 * restore archived products back to approved, and hard delete (the
 * server also removes the private Blob).
 */
export function AdminProducts() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [reason, setReason] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiSuccess<CategorySummary[]>>("/api/categories"),
  });
  const categoryById = new Map(
    (categoriesQuery.data?.data ?? []).map((c) => [c.id, c.name]),
  );

  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (status) query.set("status", status);
  if (search) query.set("search", search);

  const productsQuery = useQuery({
    queryKey: ["admin-products", page, status, search],
    queryFn: () =>
      apiGet<ApiSuccess<AdminProductsPage>>(`/api/products/admin?${query.toString()}`),
  });
  const products = productsQuery.data?.data?.products ?? [];
  const pagination = productsQuery.data?.data?.pagination;

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["admin-products"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    void queryClient.invalidateQueries({ queryKey: ["products"] });
  }

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      apiPatch<ApiSuccess<SellerProduct>>(`/api/products/admin/${id}/approve`),
    onSuccess: () => {
      toast.success("Product approved");
      refresh();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not approve."),
  });

  const rejectMutation = useMutation({
    mutationFn: (payload: { id: string; reason: string }) =>
      apiPatch<ApiSuccess<SellerProduct>>(`/api/products/admin/${payload.id}/reject`, {
        reason: payload.reason,
      }),
    onSuccess: () => {
      toast.success("Product rejected", { description: "The seller sees your reason." });
      setDialog(null);
      setReason("");
      refresh();
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.message : "Could not reject.";
      setDialogError(message);
      toast.error(message);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) =>
      apiPatch<ApiSuccess<SellerProduct>>(`/api/products/admin/${id}/archive`),
    onSuccess: () => {
      toast.success("Product archived");
      refresh();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not archive."),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) =>
      apiPatch<ApiSuccess<SellerProduct>>(`/api/products/admin/${id}/restore`),
    onSuccess: () => {
      toast.success("Product restored", { description: "The product is approved and live again." });
      refresh();
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "Could not restore."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete<ApiSuccess<SellerProduct>>(`/api/products/admin/${id}`),
    onSuccess: () => {
      toast.success("Product deleted", { description: "Its stored file was removed too." });
      setDialog(null);
      refresh();
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.message : "Could not delete.";
      setDialogError(message);
      toast.error(message);
    },
  });

  const busy =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    archiveMutation.isPending ||
    restoreMutation.isPending ||
    deleteMutation.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Products</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Moderate every listing. Approving publishes it; rejecting stores a reason the seller
          sees on their products page.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <label htmlFor="adminProductStatus" className="mb-1.5 block text-sm font-medium">
            Status
          </label>
          <select
            id="adminProductStatus"
            className={selectClass}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_VARIANTS[value].label}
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
            placeholder="Search product name"
            aria-label="Search products"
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

      {productsQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : productsQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load products</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {productsQuery.error instanceof ApiError
                ? productsQuery.error.message
                : "Something went wrong while loading products."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void productsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="px-6 py-10 text-center text-sm text-muted-foreground">
            No products match these filters.
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="space-y-3">
            {products.map((product) => {
              const badge = STATUS_VARIANTS[product.status];
              return (
                <li key={product.id}>
                  <Card>
                    <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/products/${product.id}`}
                            className="truncate font-semibold hover:text-primary"
                          >
                            {product.name}
                          </Link>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </p>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {categoryById.get(product.categoryId) ?? "Uncategorised"} ·{" "}
                          {formatMoney(product.discountPrice ?? product.price)}
                          {product.discountPrice !== null
                            ? ` (was ${formatMoney(product.price)})`
                            : ""}{" "}
                          · Seller{" "}
                          <Link
                            href={`/sellers/${product.sellerId}`}
                            className="font-medium text-foreground hover:text-primary"
                          >
                            {product.seller?.name ?? product.sellerId.slice(-6)}
                          </Link>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Submitted {dateFormatter.format(new Date(product.createdAt))}
                          {product.status === "rejected" && product.rejectionReason
                            ? ` · Reason: ${product.rejectionReason}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {product.status === "pending" ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy}
                              onClick={() => approveMutation.mutate(product.id)}
                            >
                              <CheckCircle2 aria-hidden />
                              Approve
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="hover:text-destructive"
                              disabled={busy}
                              onClick={() => {
                                setDialog({ kind: "reject", product });
                                setReason("");
                                setDialogError(null);
                              }}
                            >
                              <XCircle aria-hidden />
                              Reject
                            </Button>
                          </>
                        ) : null}
                        {product.status !== "archived" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => archiveMutation.mutate(product.id)}
                          >
                            <Archive aria-hidden />
                            Archive
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => restoreMutation.mutate(product.id)}
                          >
                            <RotateCcw aria-hidden />
                            Restore
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="hover:text-destructive"
                          disabled={busy}
                          onClick={() => {
                            setDialog({ kind: "delete", product });
                            setDialogError(null);
                          }}
                        >
                          <Trash2 aria-hidden />
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>

          {pagination && pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} products)
              </span>
              <Button type="button" variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}>
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog?.kind === "reject" ? "Reject this product?" : "Delete this product?"}
            </DialogTitle>
            <DialogDescription>
              {dialog?.product.name}
              {dialog?.kind === "reject"
                ? " will be hidden from the marketplace and the seller sees your reason."
                : " is permanently deleted together with its stored file. This cannot be undone."}
            </DialogDescription>
          </DialogHeader>

          {dialog?.kind === "reject" ? (
            <div className="space-y-2">
              <Label htmlFor="rejectProductReason">Reason (required)</Label>
              <Textarea
                id="rejectProductReason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                maxLength={500}
                disabled={rejectMutation.isPending}
                placeholder="What should the seller fix?"
              />
            </div>
          ) : null}

          {dialogError ? (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {dialogError}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(null)}>
              Cancel
            </Button>
            {dialog?.kind === "reject" ? (
              <Button
                type="button"
                variant="destructive"
                disabled={busy || !reason.trim()}
                onClick={() =>
                  dialog && rejectMutation.mutate({ id: dialog.product.id, reason: reason.trim() })
                }
              >
                {rejectMutation.isPending ? "Rejecting…" : "Reject product"}
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() => dialog && deleteMutation.mutate(dialog.product.id)}
              >
                {deleteMutation.isPending ? "Deleting…" : "Delete permanently"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

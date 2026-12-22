"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Eye, Package, Pencil, Plus, TriangleAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { apiDelete, apiGet, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/cart";
import type {
  ApiSuccess,
  CategorySummary,
  ProductStatus,
  SellerProduct,
  SellerProductsPage,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "approved", label: "Approved" },
  { value: "pending", label: "Pending review" },
  { value: "rejected", label: "Rejected" },
  { value: "archived", label: "Archived" },
];

const STATUS_VARIANTS: Record<
  ProductStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  approved: { label: "Approved", variant: "default" },
  pending: { label: "Pending review", variant: "secondary" },
  rejected: { label: "Rejected", variant: "destructive" },
  archived: { label: "Archived", variant: "outline" },
};

const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

/**
 * Seller product management (C23): paginated own-products table from S10
 * (`GET /api/products/me`) with status filter, rejection-reason banner,
 * public view, edit (→ back to pending), and soft-archive actions.
 */
export function SellerProducts() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [archiveTarget, setArchiveTarget] = useState<SellerProduct | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiSuccess<CategorySummary[]>>("/api/categories"),
  });
  const categoryById = new Map(
    (categoriesQuery.data?.data ?? []).map((c) => [c.id, c.name]),
  );

  const productsQuery = useQuery({
    queryKey: ["seller-products", page, statusFilter],
    queryFn: () =>
      apiGet<ApiSuccess<SellerProductsPage>>(
        `/api/products/me?page=${page}&pageSize=${PAGE_SIZE}${statusFilter ? `&status=${statusFilter}` : ""}`,
      ),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => apiDelete<ApiSuccess<SellerProduct>>(`/api/products/${id}`),
    onSuccess: () => {
      setArchiveTarget(null);
      toast.success("Product archived");
      void queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      void queryClient.invalidateQueries({ queryKey: ["seller-stats"] });
    },
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "Could not archive this product."),
  });

  const products = productsQuery.data?.data?.products ?? [];
  const pagination = productsQuery.data?.data?.pagination;
  const rejected = products.filter((p) => p.status === "rejected");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your listings — edits send a product back to pending review.
          </p>
        </div>
        <Link href="/dashboard/seller/products/add" className={buttonVariants({ size: "sm" })}>
          <Plus aria-hidden />
          Add product
        </Link>
      </div>

      {rejected.length > 0 ? (
        <div
          role="alert"
          className="space-y-1.5 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
        >
          <p className="flex items-center gap-2 font-semibold">
            <TriangleAlert className="size-4 text-destructive" aria-hidden />
            {rejected.length} rejected {rejected.length === 1 ? "product" : "products"} need attention
          </p>
          {rejected.map((product) => (
            <p key={product.id} className="text-muted-foreground">
              <span className="font-medium text-foreground">{product.name}</span>
              {product.rejectionReason ? ` — "${product.rejectionReason}"` : ""} Edit it and
              resubmit for review.
            </p>
          ))}
        </div>
      ) : null}

      <div className="w-full max-w-xs">
        <label htmlFor="statusFilter" className="mb-1.5 block text-sm font-medium">
          Filter by status
        </label>
        <select
          id="statusFilter"
          className={selectClass}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          {STATUS_FILTERS.map((option) => (
            <option key={option.value || "all"} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {productsQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : productsQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load your products</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {productsQuery.error instanceof ApiError
                ? productsQuery.error.message
                : "Something went wrong while loading your products."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void productsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <Package className="size-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-semibold">
              {statusFilter ? "No products with this status" : "No products yet"}
            </p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {statusFilter
                ? "Try a different status filter."
                : "Add your first product and it will appear here after admin review."}
            </p>
            {!statusFilter ? (
              <Link href="/dashboard/seller/products/add" className={cn(buttonVariants(), "mt-4")}>
                <Plus aria-hidden />
                Add a product
              </Link>
            ) : null}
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
                      <TableHead>Product</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Sales</TableHead>
                      <TableHead className="text-right">Rating</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Added</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {products.map((product) => {
                      const status = STATUS_VARIANTS[product.status];
                      const archived = product.status === "archived";
                      return (
                        <TableRow key={product.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              {product.images[0] ? (
                                <Image
                                  src={product.images[0]}
                                  alt={product.name}
                                  width={44}
                                  height={44}
                                  className="size-11 shrink-0 rounded-lg object-cover"
                                />
                              ) : (
                                <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-xs font-bold text-primary">
                                  {product.name.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <Link
                                  href={`/products/${product.id}`}
                                  className="line-clamp-1 font-medium hover:text-primary"
                                >
                                  {product.name}
                                </Link>
                                {product.status === "rejected" && product.rejectionReason ? (
                                  <p className="line-clamp-1 text-xs text-destructive">
                                    {product.rejectionReason}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {categoryById.get(product.categoryId) ?? "—"}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {product.discountPrice !== null && product.discountPrice < product.price ? (
                              <>
                                <span className="font-semibold text-primary">
                                  {formatMoney(product.discountPrice)}
                                </span>{" "}
                                <span className="text-muted-foreground line-through">
                                  {formatMoney(product.price)}
                                </span>
                              </>
                            ) : (
                              <span className="font-semibold">{formatMoney(product.price)}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{product.totalSales}</TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            {product.ratingCount > 0 ? `${product.avgRating.toFixed(1)} (${product.ratingCount})` : "—"}
                          </TableCell>
                          <TableCell>
                            <Badge variant={status.variant}>{status.label}</Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {dateFormatter.format(new Date(product.createdAt))}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`View ${product.name} public page`}
                                onClick={() => window.open(`/products/${product.id}`, "_blank")}
                              >
                                <Eye aria-hidden />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Edit ${product.name}`}
                                disabled={archived}
                                onClick={() =>
                                  router.push(`/dashboard/seller/products/${product.id}/edit`)
                                }
                              >
                                <Pencil aria-hidden />
                              </Button>
                              {!archived ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Archive ${product.name}`}
                                  className="hover:text-destructive"
                                  onClick={() => setArchiveTarget(product)}
                                >
                                  <Archive aria-hidden />
                                </Button>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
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
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} products)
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
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive this product?</DialogTitle>
            <DialogDescription>
              {archiveTarget ? (
                <>
                  <span className="font-medium text-foreground">{archiveTarget.name}</span> will
                  be removed from the marketplace. Past orders and downloads stay intact — archiving
                  is a soft delete.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={archiveMutation.isPending} onClick={() => setArchiveTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={archiveMutation.isPending}
              onClick={() => archiveTarget && archiveMutation.mutate(archiveTarget.id)}
            >
              {archiveMutation.isPending ? "Archiving…" : "Archive product"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

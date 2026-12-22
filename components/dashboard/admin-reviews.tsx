"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquareText, ShieldX, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { StarsRow } from "@/components/reviews/product-reviews";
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
import { apiGet, apiPatch, ApiError } from "@/lib/api";
import type { ApiSuccess, ProductReview, ProductReviewsPage } from "@/lib/types";

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

/**
 * Admin review moderation (C29): all reviews (removed ones flagged) from
 * S15 `GET /api/reviews` with comment search + rating filter, and a
 * remove action that requires a reason (soft-remove; the product rating
 * is recomputed server-side).
 */
export function AdminReviews() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [rating, setRating] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [removeTarget, setRemoveTarget] = useState<ProductReview | null>(null);
  const [reason, setReason] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);

  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (rating) query.set("rating", rating);
  if (search) query.set("search", search);

  const reviewsQuery = useQuery({
    queryKey: ["admin-reviews", page, rating, search],
    queryFn: () => apiGet<ApiSuccess<ProductReviewsPage>>(`/api/reviews?${query.toString()}`),
  });
  const reviews = reviewsQuery.data?.data?.reviews ?? [];
  const pagination = reviewsQuery.data?.data?.pagination;

  const removeMutation = useMutation({
    mutationFn: (payload: { id: string; reason: string }) =>
      apiPatch<ApiSuccess<ProductReview>>(`/api/reviews/${payload.id}/remove`, {
        reason: payload.reason,
      }),
    onSuccess: () => {
      toast.success("Review removed");
      setRemoveTarget(null);
      setReason("");
      void queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      void queryClient.invalidateQueries({ queryKey: ["product-reviews"] });
    },
    onError: (err) => {
      const message = err instanceof ApiError ? err.message : "Could not remove the review.";
      setDialogError(message);
      toast.error(message);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reviews</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Moderate buyer reviews. Removing requires a reason and recalculates the product rating.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <label htmlFor="adminReviewRating" className="mb-1.5 block text-sm font-medium">
            Rating
          </label>
          <select
            id="adminReviewRating"
            className={selectClass}
            value={rating}
            onChange={(e) => {
              setRating(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {value} star{value === 1 ? "" : "s"}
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
            placeholder="Search review text"
            aria-label="Search reviews"
          />
          <Button type="submit" variant="outline">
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

      {reviewsQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : reviewsQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load reviews</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {reviewsQuery.error instanceof ApiError
                ? reviewsQuery.error.message
                : "Something went wrong while loading reviews."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void reviewsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : reviews.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <MessageSquareText className="size-10 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-semibold">No reviews match these filters</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="space-y-3">
            {reviews.map((review) => (
              <li key={review.id}>
                <Card>
                  <CardContent className="px-5 py-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span className="font-medium">{review.buyer?.name ?? "Buyer"}</span>
                      <StarsRow rating={review.rating} />
                      {review.product ? (
                        <Link
                          href={`/products/${review.productId}`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          {review.product.name}
                        </Link>
                      ) : null}
                      {review.removedAt ? <Badge variant="destructive">Removed</Badge> : null}
                      <span className="text-xs text-muted-foreground">
                        {dateFormatter.format(new Date(review.createdAt))}
                      </span>
                      {!review.removedAt ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="ml-auto hover:text-destructive"
                          onClick={() => {
                            setRemoveTarget(review);
                            setReason("");
                            setDialogError(null);
                          }}
                        >
                          <ShieldX aria-hidden />
                          Remove
                        </Button>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm whitespace-pre-line text-foreground/90">
                      {review.comment}
                    </p>
                    {review.removedAt && review.removalReason ? (
                      <p className="mt-1 text-xs text-destructive">
                        Removal reason: {review.removalReason}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>

          {pagination && pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} reviews)
              </span>
              <Button type="button" variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}>
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove this review?</DialogTitle>
            <DialogDescription>
              It disappears from the product page and the product rating is recalculated. The
              buyer still sees it flagged with your reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="removeReviewReason">Reason (required)</Label>
            <Textarea
              id="removeReviewReason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={500}
              disabled={removeMutation.isPending}
              placeholder="e.g. Spam, abusive language, off-topic…"
            />
          </div>
          {dialogError ? (
            <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {dialogError}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={removeMutation.isPending} onClick={() => setRemoveTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={removeMutation.isPending || !reason.trim()}
              onClick={() =>
                removeTarget &&
                removeMutation.mutate({ id: removeTarget.id, reason: reason.trim() })
              }
            >
              {removeMutation.isPending ? "Removing…" : "Remove review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquareText, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { StarInput, StarsRow } from "@/components/reviews/product-reviews";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPatch, ApiError } from "@/lib/api";
import type { ApiSuccess, ProductReview, ProductReviewsPage } from "@/lib/types";

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

/**
 * Buyer reviews (C20): the buyer's own S15 reviews (incl. admin-removed
 * ones, flagged with their reason) with the same edit/delete furniture
 * as the product-page section (C16).
 */
export function BuyerReviews() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState(0);
  const [editComment, setEditComment] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ProductReview | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const reviewsQuery = useQuery({
    queryKey: ["buyer-reviews", page],
    queryFn: () =>
      apiGet<ApiSuccess<ProductReviewsPage>>(`/api/reviews/me?page=${page}&pageSize=${PAGE_SIZE}`),
  });

  const reviews = reviewsQuery.data?.data?.reviews ?? [];
  const pagination = reviewsQuery.data?.data?.pagination;

  function refreshReviews() {
    void queryClient.invalidateQueries({ queryKey: ["buyer-reviews"] });
    void queryClient.invalidateQueries({ queryKey: ["my-reviews"] });
    void queryClient.invalidateQueries({ queryKey: ["product-reviews"] });
    void queryClient.invalidateQueries({ queryKey: ["buyer-stats"] });
  }

  const updateMutation = useMutation({
    mutationFn: (id: string) =>
      apiPatch<ApiSuccess<ProductReview>>(`/api/reviews/${id}`, {
        rating: editRating,
        comment: editComment,
      }),
    onSuccess: () => {
      setEditingId(null);
      setFormError(null);
      toast.success("Review updated");
      refreshReviews();
    },
    onError: (err) => {
      const message = errorMessage(err, "Could not update your review.");
      setFormError(message);
      toast.error(message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete<ApiSuccess<{ id: string }>>(`/api/reviews/${id}`),
    onSuccess: () => {
      setDeleteTarget(null);
      toast.success("Review deleted");
      refreshReviews();
    },
    onError: (err) => toast.error(errorMessage(err, "Could not delete your review.")),
  });

  function startEdit(review: ProductReview) {
    setEditingId(review.id);
    setEditRating(review.rating);
    setEditComment(review.comment);
    setFormError(null);
  }

  function onSubmitEdit(id: string) {
    if (editRating === 0) {
      setFormError("Please choose a star rating.");
      return;
    }
    if (!editComment.trim()) {
      setFormError("Please write a short review.");
      return;
    }
    setFormError(null);
    updateMutation.mutate(id);
  }

  const busy = updateMutation.isPending || deleteMutation.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My reviews</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Reviews you&apos;ve written on products you purchased. Editing and deleting work the
          same as on the product page.
        </p>
      </div>

      {reviewsQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : reviewsQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <p className="font-semibold">Couldn&apos;t load your reviews</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {reviewsQuery.error instanceof ApiError
                ? reviewsQuery.error.message
                : "Something went wrong while loading your reviews."}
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
            <p className="mt-3 font-semibold">No reviews yet</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              After buying a product, you can review it from its product page — your reviews will
              collect here.
            </p>
            <Link
              href="/dashboard/buyer/purchases"
              className="mt-4 inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              View purchases
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-3">
            {reviews.map((review) => {
              const removed = Boolean(review.removedAt);
              const isEditing = editingId === review.id;
              return (
                <Card key={review.id}>
                  <CardContent className="px-5 py-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <Link
                        href={`/products/${review.productId}`}
                        className="font-semibold hover:text-primary"
                      >
                        {review.product?.name ?? "Digital product"}
                      </Link>
                      <StarsRow rating={review.rating} />
                      {removed ? <Badge variant="destructive">Removed</Badge> : null}
                      <span className="text-xs text-muted-foreground">
                        {dateFormatter.format(new Date(review.createdAt))}
                      </span>
                    </div>

                    {removed ? (
                      <p className="mt-2 text-sm text-muted-foreground" role="note">
                        Removed by moderation
                        {review.removalReason ? `: “${review.removalReason}”` : "."} This review
                        no longer appears publicly or counts toward the rating.
                      </p>
                    ) : isEditing ? (
                      <div className="mt-3 space-y-3">
                        <StarInput value={editRating} onChange={setEditRating} disabled={busy} />
                        <Textarea
                          value={editComment}
                          onChange={(e) => setEditComment(e.target.value)}
                          rows={3}
                          maxLength={1000}
                          disabled={busy}
                          aria-label="Your review"
                        />
                        {formError ? (
                          <p role="alert" className="text-sm text-destructive">
                            {formError}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            disabled={busy}
                            onClick={() => onSubmitEdit(review.id)}
                          >
                            {updateMutation.isPending ? "Saving…" : "Save changes"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => {
                              setEditingId(null);
                              setFormError(null);
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="mt-2 text-sm whitespace-pre-line text-foreground/90">
                          {review.comment}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button type="button" size="sm" variant="outline" onClick={() => startEdit(review)}>
                            <Pencil aria-hidden />
                            Edit review
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="hover:text-destructive"
                            onClick={() => setDeleteTarget(review)}
                          >
                            <Trash2 aria-hidden />
                            Delete review
                          </Button>
                        </div>
                      </>
                    )}

                    {removed ? (
                      <div className="mt-3">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="hover:text-destructive"
                          onClick={() => setDeleteTarget(review)}
                        >
                          <Trash2 aria-hidden />
                          Delete review
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>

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
                Page {pagination.page} of {pagination.totalPages}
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
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your review?</DialogTitle>
            <DialogDescription>
              This permanently removes your review
              {deleteTarget?.product?.name ? ` of ${deleteTarget.product.name}` : ""}. The product
              rating will update immediately.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

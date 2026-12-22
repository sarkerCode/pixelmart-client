"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Star, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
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
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import type { ApiSuccess, ProductReview, ProductReviewsPage } from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export function StarsRow({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("flex items-center gap-0.5", className)} aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          aria-hidden
          className={index < rating ? "size-4 fill-warning text-warning" : "size-4 text-muted-foreground/40"}
        />
      ))}
    </span>
  );
}

export function StarInput({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;
  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHovered(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={disabled}
          aria-label={`Rate ${star} star${star === 1 ? "" : "s"}`}
          aria-pressed={value === star}
          className="rounded p-0.5 transition-colors hover:bg-muted disabled:opacity-50"
          onMouseEnter={() => setHovered(star)}
          onFocus={() => setHovered(star)}
          onClick={() => onChange(star)}
        >
          <Star
            aria-hidden
            className={star <= shown ? "size-6 fill-warning text-warning" : "size-6 text-muted-foreground/40"}
          />
        </button>
      ))}
      <span className="ml-1 text-sm text-muted-foreground">{shown ? `${shown}/5` : "Select a rating"}</span>
    </div>
  );
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

/**
 * Product reviews section (C16, S15-backed): verified list with
 * pagination; signed-in buyers who purchased can create one review and
 * edit/delete their own (confirm dialog). Eligibility is enforced
 * server-side (paid-only, one per buyer/product, seller cannot review
 * own product); the UI hides the form for guests, the seller, non-buyer
 * roles, and buyers who already reviewed, and surfaces server messages.
 */
export function ProductReviews({ productId, sellerId }: { productId: string; sellerId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, isPending: sessionPending } = useSession();
  const [page, setPage] = useState(1);

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editRating, setEditRating] = useState(0);
  const [editComment, setEditComment] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  const sessionUser = session?.user as
    | { id?: string; role?: unknown }
    | undefined;
  const sessionUserId = sessionUser?.id;
  const sessionRole = typeof sessionUser?.role === "string" ? sessionUser.role : null;
  const isOwnProduct = Boolean(sessionUserId) && sessionUserId === sellerId;

  const reviewsQuery = useQuery({
    queryKey: ["product-reviews", productId, page],
    queryFn: () =>
      apiGet<ApiSuccess<ProductReviewsPage>>(
        `/api/reviews/product/${productId}?page=${page}&pageSize=${PAGE_SIZE}`,
      ),
  });

  const myReviewsQuery = useQuery({
    queryKey: ["my-reviews"],
    enabled: Boolean(session?.user),
    queryFn: () =>
      apiGet<ApiSuccess<ProductReviewsPage>>("/api/reviews/me?page=1&pageSize=100"),
    retry: false,
  });

  const myReviewForProduct = myReviewsQuery.data?.data?.reviews?.find(
    (review) => review.productId === productId,
  );
  const myLiveReview = myReviewForProduct?.removedAt ? undefined : myReviewForProduct;

  function refreshReviews() {
    void queryClient.invalidateQueries({ queryKey: ["product-reviews", productId] });
    void queryClient.invalidateQueries({ queryKey: ["my-reviews"] });
    router.refresh();
  }

  const createMutation = useMutation({
    mutationFn: () => apiPost<ApiSuccess<ProductReview>>("/api/reviews", { productId, rating, comment }),
    onSuccess: () => {
      setRating(0);
      setComment("");
      setFormError(null);
      toast.success("Review published");
      refreshReviews();
    },
    onError: (err) => {
      const message = errorMessage(err, "Could not publish your review.");
      setFormError(message);
      toast.error(message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      apiPatch<ApiSuccess<ProductReview>>(`/api/reviews/${myLiveReview?.id}`, {
        rating: editRating,
        comment: editComment,
      }),
    onSuccess: () => {
      setEditing(false);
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
    mutationFn: () => apiDelete<ApiSuccess<{ id: string }>>(`/api/reviews/${myLiveReview?.id}`),
    onSuccess: () => {
      setDeleteOpen(false);
      setEditing(false);
      toast.success("Review deleted");
      refreshReviews();
    },
    onError: (err) => toast.error(errorMessage(err, "Could not delete your review.")),
  });

  function onSubmitCreate() {
    if (rating === 0) {
      setFormError("Please choose a star rating.");
      return;
    }
    if (!comment.trim()) {
      setFormError("Please write a short review.");
      return;
    }
    setFormError(null);
    createMutation.mutate();
  }

  function startEdit() {
    if (!myLiveReview) return;
    setEditRating(myLiveReview.rating);
    setEditComment(myLiveReview.comment);
    setEditing(true);
    setFormError(null);
  }

  function onSubmitEdit() {
    if (editRating === 0) {
      setFormError("Please choose a star rating.");
      return;
    }
    if (!editComment.trim()) {
      setFormError("Please write a short review.");
      return;
    }
    setFormError(null);
    updateMutation.mutate();
  }

  const reviews = reviewsQuery.data?.data?.reviews ?? [];
  const pagination = reviewsQuery.data?.data?.pagination;
  const busy = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  return (
    <div className="space-y-6">
      {/* --- form / own-review area --- */}
      {sessionPending || (session?.user && myReviewsQuery.isPending) ? (
        <Skeleton className="h-36 w-full" />
      ) : !session?.user ? (
        <div className="rounded-xl bg-secondary px-4 py-4 text-sm">
          <p className="font-medium">Purchased this product?</p>
          <p className="mt-1 text-muted-foreground">
            Sign in with your buyer account to write a review. Only verified buyers can review.
          </p>
          <Link
            href={`/login?returnTo=${encodeURIComponent(`/products/${productId}`)}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3")}
          >
            Sign in to review
          </Link>
        </div>
      ) : isOwnProduct ? (
        <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
          This is your product — sellers can&apos;t review their own listings.
        </p>
      ) : sessionRole && sessionRole !== "buyer" ? (
        <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
          Only buyer accounts can write reviews.
        </p>
      ) : myReviewForProduct?.removedAt ? (
        <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground" role="note">
          Your previous review of this product was removed by moderation
          {myReviewForProduct.removalReason ? `: “${myReviewForProduct.removalReason}”` : "."} It
          no longer appears publicly.
        </p>
      ) : myLiveReview ? (
        <div className="rounded-xl border bg-card px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Your review</p>
            <StarsRow rating={myLiveReview.rating} />
          </div>
          <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">{myLiveReview.comment}</p>
          {editing ? (
            <div className="mt-4 space-y-3">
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
                <Button type="button" size="sm" disabled={busy} onClick={onSubmitEdit}>
                  {updateMutation.isPending ? "Saving…" : "Save changes"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false);
                    setFormError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={startEdit}>
                <Pencil aria-hidden />
                Edit review
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 aria-hidden />
                Delete review
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border bg-card px-4 py-4">
          <p className="font-semibold">Write a review</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Only buyers who purchased this product can review it — the server verifies your order
            when you submit.
          </p>
          <div className="mt-3 space-y-3">
            <StarInput value={rating} onChange={setRating} disabled={busy} />
            <Textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="What did you think of this product?"
              disabled={busy}
              aria-label="Your review"
            />
            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}
            <Button type="button" disabled={busy} onClick={onSubmitCreate}>
              {createMutation.isPending ? "Publishing…" : "Publish review"}
            </Button>
          </div>
        </div>
      )}

      {/* --- verified list --- */}
      {reviewsQuery.isPending ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : reviewsQuery.isError ? (
        <div className="rounded-xl border px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground">Reviews could not be loaded right now.</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void reviewsQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : reviews.length === 0 ? (
        <p className="rounded-xl bg-secondary px-4 py-6 text-center text-sm text-muted-foreground">
          No reviews yet — be the first verified buyer to review this product.
        </p>
      ) : (
        <>
          <ul className="divide-y rounded-xl border bg-card">
            {reviews.map((review) => (
              <li key={review.id} className="px-4 py-4 sm:px-5">
                <div className="flex items-start gap-3">
                  {review.buyer?.image ? (
                    <Image
                      src={review.buyer.image}
                      alt={review.buyer.name}
                      width={36}
                      height={36}
                      className="size-9 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                      {review.buyer ? initialsFor(review.buyer.name) || "B" : "B"}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium">{review.buyer?.name ?? "Verified buyer"}</span>
                      <StarsRow rating={review.rating} />
                      <span className="text-xs text-muted-foreground">
                        {dateFormatter.format(new Date(review.createdAt))}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm whitespace-pre-line text-foreground/90">
                      {review.comment}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>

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

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your review?</DialogTitle>
            <DialogDescription>
              This permanently removes your review of this product. The product rating will update
              immediately.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

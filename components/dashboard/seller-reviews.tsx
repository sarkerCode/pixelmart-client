"use client";

import { useQuery } from "@tanstack/react-query";
import { MessageSquareText, TriangleAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { StarsRow } from "@/components/reviews/product-reviews";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiGet, ApiError } from "@/lib/api";
import type {
  ApiSuccess,
  ProductReviewsPage,
  SellerProductsPage,
} from "@/lib/types";

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/**
 * Seller reviews (C25, read-only): live reviews on the seller's own
 * products from `GET /api/reviews/seller`, filterable by one of the
 * seller's products and by rating. Moderation stays admin-only (S15).
 */
export function SellerReviews() {
  const [page, setPage] = useState(1);
  const [productId, setProductId] = useState("");
  const [rating, setRating] = useState("");

  const productsQuery = useQuery({
    queryKey: ["seller-products-all-names"],
    queryFn: () =>
      apiGet<ApiSuccess<SellerProductsPage>>("/api/products/me?page=1&pageSize=100"),
  });
  const products = productsQuery.data?.data?.products ?? [];

  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (productId) query.set("productId", productId);
  if (rating) query.set("rating", rating);

  const reviewsQuery = useQuery({
    queryKey: ["seller-reviews", page, productId, rating],
    queryFn: () => apiGet<ApiSuccess<ProductReviewsPage>>(`/api/reviews/seller?${query.toString()}`),
  });

  const reviews = reviewsQuery.data?.data?.reviews ?? [];
  const pagination = reviewsQuery.data?.data?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reviews</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Read-only feedback from verified buyers of your products.
        </p>
      </div>

      <div className="grid max-w-xl gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="reviewProductFilter" className="mb-1.5 block text-sm font-medium">
            Product
          </label>
          <select
            id="reviewProductFilter"
            className={selectClass}
            value={productId}
            disabled={productsQuery.isPending}
            onChange={(e) => {
              setProductId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All products</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="reviewRatingFilter" className="mb-1.5 block text-sm font-medium">
            Rating
          </label>
          <select
            id="reviewRatingFilter"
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
            <p className="mt-3 font-semibold">Couldn&apos;t load your reviews</p>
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
            <p className="mt-3 font-semibold">
              {productId || rating ? "No reviews match these filters" : "No reviews yet"}
            </p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Verified buyers can review your products after a paid purchase.
            </p>
          </CardContent>
        </Card>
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
                    {review.product ? (
                      <Link
                        href={`/products/${review.productId}`}
                        className="mt-0.5 inline-block text-xs font-medium text-primary hover:underline"
                      >
                        {review.product.name}
                      </Link>
                    ) : null}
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
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} reviews)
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
    </div>
  );
}

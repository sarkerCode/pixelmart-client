"use client";

import { useQuery } from "@tanstack/react-query";
import { MessageSquareQuote, Star, Store, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiGet } from "@/lib/api";
import type { ApiSuccess, HomeFeeds } from "@/lib/types";

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function RatingStars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          className={
            index < Math.round(rating)
              ? "size-4 fill-warning text-warning"
              : "size-4 text-muted-foreground/40"
          }
          aria-hidden
        />
      ))}
    </span>
  );
}

/**
 * Featured creators + latest reviews, sharing the `/api/home` query (same
 * TanStack cache key as HomeDiscovery, so only one request is made).
 */
export function HomeCommunity() {
  const { data, isPending } = useQuery({
    queryKey: ["home"],
    queryFn: () => apiGet<ApiSuccess<HomeFeeds>>("/api/home"),
  });
  const feeds = data?.data;

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pb-4 sm:px-6 lg:px-8">
      <section aria-label="Featured creators" className="pt-12">
        <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Users className="size-6 text-primary" aria-hidden />
          Featured creators
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Independent sellers publishing on PixelMart.
        </p>

        {isPending ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" aria-busy="true">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-36 w-full rounded-xl" />
            ))}
          </div>
        ) : feeds && feeds.creators.length > 0 ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {feeds.creators.map((creator) => (
              <li key={creator.id}>
                <Link href={`/sellers/${creator.id}`} className="block h-full">
                  <Card className="h-full py-5 text-center transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <CardContent className="flex flex-col items-center gap-2 px-3">
                      {creator.image ? (
                        <Image
                          src={creator.image}
                          alt={creator.name}
                          width={48}
                          height={48}
                          className="size-12 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-primary">
                          {initialsFor(creator.name) || "P"}
                        </span>
                      )}
                      <span className="w-full truncate text-sm font-semibold">
                        {creator.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {creator.productCount} {creator.productCount === 1 ? "product" : "products"}
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 rounded-xl border border-dashed bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            No creators yet.
          </p>
        )}
      </section>

      <section aria-label="Latest reviews" className="pt-12">
        <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <MessageSquareQuote className="size-6 text-primary" aria-hidden />
          What buyers are saying
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The latest reviews from verified purchases.
        </p>

        {isPending ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-40 w-full rounded-xl" />
            ))}
          </div>
        ) : feeds && feeds.latestReviews.length > 0 ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {feeds.latestReviews.map((review) => (
              <li key={review.id}>
                <Card className="h-full">
                  <CardContent className="flex h-full flex-col gap-2 px-4">
                    <RatingStars rating={review.rating} />
                    <p className="line-clamp-3 flex-1 text-sm text-muted-foreground">
                      &ldquo;{review.comment}&rdquo;
                    </p>
                    <div className="border-t pt-2 text-xs">
                      <p className="truncate font-medium">{review.buyer?.name ?? "Verified buyer"}</p>
                      <Link
                        href={`/products/${review.productId}`}
                        className="flex items-center gap-1 text-muted-foreground transition-colors hover:text-primary"
                      >
                        <Store className="size-3 shrink-0" aria-hidden />
                        <span className="truncate">{review.product.name}</span>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 rounded-xl border border-dashed bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            No reviews yet.
          </p>
        )}
      </section>
    </div>
  );
}

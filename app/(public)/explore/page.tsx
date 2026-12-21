import type { Metadata } from "next";
import { Suspense } from "react";

import { ExploreContent } from "@/components/explore/explore-content";
import { ProductCardSkeleton } from "@/components/product/product-card";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Explore" };

function ExploreFallback() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8" aria-busy="true">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="mt-3 h-5 w-96 max-w-full" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <Skeleton className="hidden h-[420px] w-full rounded-xl lg:block" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<ExploreFallback />}>
      <ExploreContent />
    </Suspense>
  );
}

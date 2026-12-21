"use client";

import { useQuery } from "@tanstack/react-query";
import { Clock, Flame, PackageSearch, Sparkles, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { ProductCard, ProductCardSkeleton } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import type { ApiSuccess, CategorySummary, HomeFeeds, PublicProduct } from "@/lib/types";

interface DiscoverySection {
  title: string;
  description: string;
  viewAllHref: string;
  icon: typeof Sparkles;
  products: PublicProduct[] | undefined;
}

function SectionSkeleton() {
  return (
    <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="mt-6 flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card px-4 py-10 text-center">
      <PackageSearch className="size-8 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground">
        No products in {label} yet. Check back soon as creators publish new work.
      </p>
    </div>
  );
}

export function HomeDiscovery() {
  const homeQuery = useQuery({
    queryKey: ["home"],
    queryFn: () => apiGet<ApiSuccess<HomeFeeds>>("/api/home"),
  });
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiSuccess<CategorySummary[]>>("/api/categories"),
  });

  if (homeQuery.isError) {
    return (
      <section aria-label="Product discovery" className="mx-auto w-full max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-12 text-center">
          <TriangleAlert className="size-8 text-destructive" aria-hidden />
          <h2 className="text-lg font-semibold">Could not load products</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Something went wrong while loading the marketplace highlights. Please try again.
          </p>
          <Button type="button" variant="outline" onClick={() => void homeQuery.refetch()}>
            Try again
          </Button>
        </div>
      </section>
    );
  }

  const feeds = homeQuery.data?.data;
  const categoryNameById = new Map(
    (categoriesQuery.data?.data ?? []).map((c) => [c.id, c.name]),
  );

  const sections: DiscoverySection[] = [
    {
      title: "Featured products",
      description: "Top-rated products from creators on PixelMart.",
      viewAllHref: "/explore",
      icon: Sparkles,
      products: feeds?.featured,
    },
    {
      title: "Trending now",
      description: "The best-selling digital products right now.",
      viewAllHref: "/explore?sort=best-selling",
      icon: Flame,
      products: feeds?.trending,
    },
    {
      title: "Recently added",
      description: "Fresh uploads from creators across the marketplace.",
      viewAllHref: "/explore?sort=recent",
      icon: Clock,
      products: feeds?.recent,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pb-16 sm:px-6 lg:px-8">
      {sections.map((section) => (
        <section key={section.title} aria-label={section.title} className="pt-12 first:pt-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                <section.icon className="size-6 text-primary" aria-hidden />
                {section.title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{section.description}</p>
            </div>
            <Link
              href={section.viewAllHref}
              className="text-sm font-medium text-primary hover:underline"
            >
              View all
            </Link>
          </div>

          {homeQuery.isPending ? (
            <SectionSkeleton />
          ) : section.products && section.products.length > 0 ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {section.products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  categoryName={categoryNameById.get(product.categoryId)}
                />
              ))}
            </div>
          ) : (
            <EmptyState label={section.title.toLowerCase()} />
          )}
        </section>
      ))}
    </div>
  );
}

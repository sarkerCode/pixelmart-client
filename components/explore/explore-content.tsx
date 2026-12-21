"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FilterX, PackageSearch, Search, SlidersHorizontal, TriangleAlert } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type KeyboardEvent } from "react";

import { ProductCard, ProductCardSkeleton } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiGet } from "@/lib/api";
import type {
  ApiSuccess,
  CategorySummary,
  Paginated,
  PublicProduct,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const RATING_OPTIONS = [
  { value: "any", label: "Any rating" },
  { value: "4.5", label: "4.5 and up" },
  { value: "4", label: "4.0 and up" },
  { value: "3", label: "3.0 and up" },
  { value: "2", label: "2.0 and up" },
] as const;

const SORT_OPTIONS = [
  { value: "recent", label: "Newest" },
  { value: "best-selling", label: "Best selling" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;

// Common digital-product extensions; the server has no fixed enum, so a
// current URL value not in this list is still shown as an option.
const FILE_TYPES = [
  "zip", "psd", "fig", "ai", "eps", "svg", "png", "jpg", "pdf", "mp4", "woff2", "otf", "ttf",
] as const;

const SEARCH_DEBOUNCE_MS = 400;

export function ExploreContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const search = searchParams.get("search") ?? "";
  const categoryId = searchParams.get("categoryId") ?? "";
  const rating = searchParams.get("rating") ?? "";
  const fileType = searchParams.get("fileType") ?? "";
  const sort = searchParams.get("sort") ?? "recent";
  const minPrice = searchParams.get("minPrice") ?? "";
  const maxPrice = searchParams.get("maxPrice") ?? "";

  /** Replace the URL query (filters reset pagination unless `keepPage`). */
  const setParams = useCallback(
    (updates: Record<string, string | null>, { keepPage = false } = {}) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") params.delete(key);
        else params.set(key, value);
      }
      if (!keepPage) params.delete("page");
      params.delete("pageSize");
      const queryString = params.toString();
      router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  // Debounced search: the input is a controlled draft that falls back to
  // the URL value, so back/forward and "clear" stay in sync without effects
  // writing state.
  const [searchDraft, setSearchDraft] = useState<string | null>(null);
  const searchValue = searchDraft ?? search;
  useEffect(() => {
    if (searchDraft === null || searchDraft === search) return;
    const timer = setTimeout(() => {
      setParams({ search: searchDraft });
      setSearchDraft(null);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchDraft, search, setParams]);

  const queryString = searchParams.toString();
  const productsQuery = useQuery({
    queryKey: ["products", queryString],
    queryFn: () =>
      apiGet<ApiSuccess<Paginated<PublicProduct>>>(
        `/api/products${queryString ? `?${queryString}` : ""}`,
      ),
    placeholderData: keepPreviousData,
  });
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiSuccess<CategorySummary[]>>("/api/categories"),
    staleTime: 5 * 60_000,
  });

  const categoryNameById = new Map(
    (categoriesQuery.data?.data ?? []).map((category) => [category.id, category.name]),
  );
  const result = productsQuery.data?.data;
  const hasActiveFilters = ["search", "categoryId", "rating", "fileType", "minPrice", "maxPrice"].some(
    (key) => searchParams.get(key),
  );

  function clearFilters() {
    setSearchDraft(null);
    router.replace(pathname, { scroll: false });
  }

  function commitPrice(key: "minPrice" | "maxPrice", raw: string) {
    const value = raw.trim();
    setParams({ [key]: value === "" ? null : value });
  }

  function onPriceKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") event.currentTarget.blur();
  }

  function goToPage(next: number) {
    setParams({ page: next <= 1 ? null : String(next) }, { keepPage: true });
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  const categoryItems = [
    { value: "all", label: "All categories" },
    ...(categoriesQuery.data?.data ?? []).map((category) => ({
      value: category.id,
      label: category.name,
    })),
  ];
  const fileTypeOptions = fileType && !(FILE_TYPES as readonly string[]).includes(fileType)
    ? [fileType, ...FILE_TYPES]
    : [...FILE_TYPES];

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Explore</h1>
          <p className="mt-2 text-muted-foreground">
            Search and filter digital products from independent creators.
          </p>
        </div>
        {result ? (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {result.total === 0
              ? "No products"
              : `Showing ${(result.page - 1) * result.pageSize + 1}–${Math.min(result.page * result.pageSize, result.total)} of ${result.total} products`}
          </p>
        ) : null}
      </div>

      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setParams({ search: searchValue });
          setSearchDraft(null);
        }}
        className="mt-6 flex max-w-2xl items-center gap-2"
      >
        <Input
          type="search"
          value={searchValue}
          onChange={(event) => setSearchDraft(event.target.value)}
          placeholder="Search products by name, description, or tag…"
          aria-label="Search products"
          className="h-11 flex-1"
        />
        <Button type="submit" className="h-11 px-5">
          <Search aria-hidden />
          Search
        </Button>
      </form>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[260px_1fr]">
        <aside aria-label="Filters">
          <div className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <SlidersHorizontal className="size-4 text-primary" aria-hidden />
                Filters
              </h2>
              {hasActiveFilters ? (
                <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                  <FilterX aria-hidden />
                  Clear
                </Button>
              ) : null}
            </div>

            <div className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="filter-category">Category</Label>
                <Select
                  items={categoryItems}
                  value={categoryId || "all"}
                  onValueChange={(value) =>
                    setParams({ categoryId: value === "all" ? null : String(value) })
                  }
                >
                  <SelectTrigger id="filter-category" className="w-full">
                    <SelectValue placeholder="All categories" />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Price range</Label>
                <div className="flex items-center gap-2">
                  <Input
                    key={`min-${minPrice}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    defaultValue={minPrice}
                    placeholder="Min"
                    aria-label="Minimum price"
                    onBlur={(event) => commitPrice("minPrice", event.target.value)}
                    onKeyDown={onPriceKeyDown}
                  />
                  <span aria-hidden className="text-muted-foreground">–</span>
                  <Input
                    key={`max-${maxPrice}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    defaultValue={maxPrice}
                    placeholder="Max"
                    aria-label="Maximum price"
                    onBlur={(event) => commitPrice("maxPrice", event.target.value)}
                    onKeyDown={onPriceKeyDown}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="filter-rating">Rating</Label>
                <Select
                  items={RATING_OPTIONS}
                  value={rating || "any"}
                  onValueChange={(value) =>
                    setParams({ rating: value === "any" ? null : String(value) })
                  }
                >
                  <SelectTrigger id="filter-rating" className="w-full">
                    <SelectValue placeholder="Any rating" />
                  </SelectTrigger>
                  <SelectContent>
                    {RATING_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="filter-file-type">File type</Label>
                <Select
                  items={[
                    { value: "any", label: "Any file type" },
                    ...fileTypeOptions.map((type) => ({ value: type, label: type.toUpperCase() })),
                  ]}
                  value={fileType || "any"}
                  onValueChange={(value) =>
                    setParams({ fileType: value === "any" ? null : String(value) })
                  }
                >
                  <SelectTrigger id="filter-file-type" className="w-full">
                    <SelectValue placeholder="Any file type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any file type</SelectItem>
                    {fileTypeOptions.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </aside>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Products</h2>
            <div className="flex items-center gap-2">
              <Label htmlFor="sort" className="text-muted-foreground">Sort by</Label>
              <Select
                items={SORT_OPTIONS}
                value={sort}
                onValueChange={(value) => setParams({ sort: value === "recent" ? null : String(value) })}
              >
                <SelectTrigger id="sort">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {productsQuery.isError ? (
            <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-12 text-center">
              <TriangleAlert className="size-8 text-destructive" aria-hidden />
              <p className="text-sm text-muted-foreground">
                Could not load products. Check your filters or try again.
              </p>
              <Button type="button" variant="outline" onClick={() => void productsQuery.refetch()}>
                Try again
              </Button>
            </div>
          ) : productsQuery.isPending ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
              {Array.from({ length: 9 }).map((_, index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          ) : result && result.data.length > 0 ? (
            <>
              <div className={cn("mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3", productsQuery.isPlaceholderData && "opacity-60")}>
                {result.data.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    categoryName={categoryNameById.get(product.categoryId)}
                  />
                ))}
              </div>
              {result.totalPages > 1 ? (
                <Pagination className="mt-8">
                  <PaginationContent>
                    <PaginationItem>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={result.page <= 1}
                        onClick={() => goToPage(result.page - 1)}
                      >
                        Previous
                      </Button>
                    </PaginationItem>
                    {pageNumbers(result.page, result.totalPages).map((entry, index) =>
                      entry === "…" ? (
                        <PaginationItem key={`ellipsis-${index}`}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      ) : (
                        <PaginationItem key={entry}>
                          <Button
                            type="button"
                            variant={entry === result.page ? "outline" : "ghost"}
                            aria-current={entry === result.page ? "page" : undefined}
                            onClick={() => goToPage(entry)}
                          >
                            {entry}
                          </Button>
                        </PaginationItem>
                      ),
                    )}
                    <PaginationItem>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={result.page >= result.totalPages}
                        onClick={() => goToPage(result.page + 1)}
                      >
                        Next
                      </Button>
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              ) : null}
            </>
          ) : (
            <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-4 py-16 text-center">
              <PackageSearch className="size-10 text-muted-foreground" aria-hidden />
              <h2 className="text-lg font-semibold">No products found</h2>
              <p className="max-w-md text-sm text-muted-foreground">
                Nothing matches your current search and filters. Try different keywords or clear the filters.
              </p>
              {hasActiveFilters ? (
                <Button type="button" variant="outline" onClick={clearFilters}>
                  <FilterX aria-hidden />
                  Clear filters
                </Button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 1, …, current-1, current, current+1, …, last (deduped, capped). */
function pageNumbers(current: number, total: number): Array<number | "…"> {
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const entries: Array<number | "…"> = [];
  for (let i = 0; i < sorted.length; i++) {
    const page = sorted[i]!;
    if (i > 0 && page - sorted[i - 1]! > 1) entries.push("…");
    entries.push(page);
  }
  return entries;
}

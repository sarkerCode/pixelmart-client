"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ProductCard, ProductCardSkeleton } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import type { ApiSuccess, CategorySummary, PublicProduct } from "@/lib/types";

interface AIRecommendResponse {
  recommended: PublicProduct[];
}

/**
 * AI recommendation widget (C11) backed by the S17 endpoint. The server
 * validates every returned id against the DB, so rendered cards are
 * always real approved products; failures surface as toasts, never a
 * broken section.
 */
export function AiRecommend() {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const [recommended, setRecommended] = useState<PublicProduct[] | null>(null);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiSuccess<CategorySummary[]>>("/api/categories"),
    staleTime: 5 * 60_000,
  });
  const categoryNameById = new Map(
    (categoriesQuery.data?.data ?? []).map((category) => [category.id, category.name]),
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      toast.error("Describe what you are looking for");
      return;
    }
    setIsLoading(true);
    setFallbackMessage(null);
    try {
      const res = await apiPost<ApiSuccess<AIRecommendResponse>>("/api/ai/recommend", {
        query: trimmed,
      });
      setSubmittedQuery(trimmed);
      setRecommended(res.data.recommended);
      setFallbackMessage(res.data.recommended.length === 0 ? res.message : null);
    } catch (err) {
      setRecommended(null);
      setSubmittedQuery(null);
      toast.error(
        err instanceof ApiError ? err.message : "AI recommendations are unavailable right now",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section
      aria-label="AI recommendations"
      className="mx-auto w-full max-w-[1320px] px-4 pt-12 sm:px-6 lg:px-8"
    >
      <div className="rounded-xl border bg-card p-6 sm:p-8">
        <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Sparkles className="size-6 text-primary" aria-hidden />
          Find products with AI
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Describe what you need and we will pick matching products from the marketplace.
        </p>

        <form onSubmit={onSubmit} role="search" className="mt-5 flex max-w-2xl items-center gap-2">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. minimal dashboard UI kit for a fintech app"
            aria-label="Describe the product you need"
            disabled={isLoading}
            className="h-11 flex-1"
          />
          <Button type="submit" disabled={isLoading} className="h-11 px-5">
            {isLoading ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {isLoading ? "Thinking…" : "Recommend"}
          </Button>
        </form>

        {isLoading ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        ) : recommended && recommended.length > 0 ? (
          <div className="mt-8">
            <h3 className="text-sm font-semibold text-muted-foreground">
              Recommendations for &ldquo;{submittedQuery}&rdquo;
            </h3>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {recommended.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  categoryName={categoryNameById.get(product.categoryId)}
                />
              ))}
            </div>
          </div>
        ) : fallbackMessage ? (
          <p className="mt-6 rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            {fallbackMessage} Try a different description.
          </p>
        ) : null}
      </div>
    </section>
  );
}

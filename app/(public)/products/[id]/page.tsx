import type { Metadata } from "next";
import {
  BadgeCheck,
  CalendarDays,
  Download,
  FileArchive,
  Star,
  Store,
  Tag,
  TriangleAlert,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BuyActions } from "@/components/product/buy-actions";
import { ProductReviews } from "@/components/reviews/product-reviews";
import { ProductGallery } from "@/components/product/product-gallery";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ApiSuccess, CategorySummary, PublicProduct } from "@/lib/types";
import { cn } from "@/lib/utils";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

type ProductResult =
  | { kind: "ok"; product: PublicProduct }
  | { kind: "not-found" }
  | { kind: "error" };

async function fetchProduct(id: string): Promise<ProductResult> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/products/${encodeURIComponent(id)}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (res.status === 404) return { kind: "not-found" };
    if (!res.ok) return { kind: "error" };
    const body = (await res.json()) as ApiSuccess<PublicProduct>;
    return body?.data ? { kind: "ok", product: body.data } : { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

const priceFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** Category display name for the details meta list (null when unavailable). */
async function fetchCategoryName(categoryId: string): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/categories`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as ApiSuccess<CategorySummary[]>;
    return body?.data?.find((c) => c.id === categoryId)?.name ?? null;
  } catch {
    return null;
  }
}
const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"] as const;
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const result = await fetchProduct(id);
  if (result.kind !== "ok") return { title: "Product not found" };
  return {
    title: result.product.name,
    description: result.product.shortDescription ?? result.product.description.slice(0, 160),
  };
}

export default async function ProductDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await fetchProduct(id);

  if (result.kind === "not-found") notFound();

  if (result.kind === "error") {
    return (
      <div className="mx-auto flex w-full max-w-[1320px] flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
        <TriangleAlert className="size-10 text-destructive" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Could not load this product</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          The marketplace API is not reachable right now. Please try again in a
          moment.
        </p>
        <Link href="/explore" className={cn(buttonVariants({ variant: "outline" }), "mt-6")}>
          Back to Explore
        </Link>
      </div>
    );
  }

  const product = result.product;
  const categoryName = await fetchCategoryName(product.categoryId);
  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price;
  const discountPercent =
    hasDiscount && product.price > 0
      ? Math.round((1 - product.discountPrice! / product.price) * 100)
      : 0;

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/" className="hover:text-foreground">Home</Link></li>
          <li aria-hidden>/</li>
          <li><Link href="/explore" className="hover:text-foreground">Explore</Link></li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="max-w-60 truncate text-foreground">{product.name}</li>
        </ol>
      </nav>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <ProductGallery images={product.images} name={product.name} />

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="uppercase">{product.fileType}</Badge>
            {product.ratingCount > 0 ? (
              <Badge variant="outline" className="gap-1">
                <Star className="fill-warning text-warning" aria-hidden />
                {product.avgRating.toFixed(1)} ({product.ratingCount})
              </Badge>
            ) : (
              <Badge variant="outline">No reviews yet</Badge>
            )}
            <Badge variant="outline" className="gap-1">
              <Download aria-hidden />
              {product.totalSales} sold
            </Badge>
          </div>

          <h1 className="mt-3 text-3xl font-bold tracking-tight">{product.name}</h1>
          {product.shortDescription ? (
            <p className="mt-2 text-muted-foreground">{product.shortDescription}</p>
          ) : null}

          <div className="mt-4 flex items-baseline gap-3">
            {hasDiscount ? (
              <>
                <span className="text-3xl font-bold text-primary">
                  {priceFormatter.format(product.discountPrice!)}
                </span>
                <span className="text-lg text-muted-foreground line-through">
                  {priceFormatter.format(product.price)}
                </span>
                <Badge>-{discountPercent}%</Badge>
              </>
            ) : (
              <span className="text-3xl font-bold">{priceFormatter.format(product.price)}</span>
            )}
          </div>

          <div className="mt-6">
            <BuyActions
              item={{
                productId: product.id,
                name: product.name,
                image: product.images[0] ?? null,
                price: product.price,
                discountPrice: product.discountPrice,
                fileType: product.fileType,
              }}
            />
          </div>

          {product.seller ? (
            <Card className="mt-6">
              <CardContent className="flex items-center gap-3 px-4">
                {product.seller.image ? (
                  <Image
                    src={product.seller.image}
                    alt={product.seller.name}
                    width={40}
                    height={40}
                    className="size-10 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-primary">
                    {product.seller.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">Sold by</p>
                  <Link
                    href={`/sellers/${product.seller.id}`}
                    className="flex items-center gap-1.5 truncate font-semibold hover:text-primary"
                  >
                    <Store className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{product.seller.name}</span>
                    <BadgeCheck className="size-4 shrink-0 text-primary" aria-hidden />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border bg-card p-4 text-sm">
            {categoryName ? (
              <div className="flex items-center gap-2">
                <Tag className="size-4 text-primary" aria-hidden />
                <div>
                  <dt className="text-xs text-muted-foreground">Category</dt>
                  <dd className="font-medium">{categoryName}</dd>
                </div>
              </div>
            ) : null}
            <div className="flex items-center gap-2">
              <FileArchive className="size-4 text-primary" aria-hidden />
              <div>
                <dt className="text-xs text-muted-foreground">File type</dt>
                <dd className="font-medium uppercase">{product.fileType}</dd>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Download className="size-4 text-primary" aria-hidden />
              <div>
                <dt className="text-xs text-muted-foreground">File size</dt>
                <dd className="font-medium">{formatBytes(product.fileSize)}</dd>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-primary" aria-hidden />
              <div>
                <dt className="text-xs text-muted-foreground">Updated</dt>
                <dd className="font-medium">{dateFormatter.format(new Date(product.updatedAt))}</dd>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Star className="size-4 text-primary" aria-hidden />
              <div>
                <dt className="text-xs text-muted-foreground">Rating</dt>
                <dd className="font-medium">
                  {product.ratingCount > 0
                    ? `${product.avgRating.toFixed(1)} / 5 (${product.ratingCount})`
                    : "Not rated yet"}
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="leading-relaxed whitespace-pre-line text-muted-foreground">
              {product.description}
            </p>
            {product.tags.length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {product.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">{tag}</Badge>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Reviews</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {product.ratingCount > 0 ? (
              <>
                <p className="flex items-center gap-2 text-2xl font-bold">
                  {product.avgRating.toFixed(1)}
                  <span className="flex" aria-hidden>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className={
                          index < Math.round(product.avgRating)
                            ? "size-5 fill-warning text-warning"
                            : "size-5 text-muted-foreground/40"
                        }
                      />
                    ))}
                  </span>
                </p>
                <p className="text-sm text-muted-foreground">
                  Based on {product.ratingCount} verified {product.ratingCount === 1 ? "review" : "reviews"}.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                This product has no reviews yet.
              </p>
            )}
            <p className="rounded-lg bg-secondary px-3 py-2 text-xs text-muted-foreground">
              Only buyers who purchased this product can review it. Read and
              write verified reviews below.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Verified reviews</CardTitle>
        </CardHeader>
        <CardContent>
          <ProductReviews productId={product.id} sellerId={product.sellerId} />
        </CardContent>
      </Card>
    </div>
  );
}

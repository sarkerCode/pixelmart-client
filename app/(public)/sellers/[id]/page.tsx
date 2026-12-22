import type { Metadata } from "next";
import { BadgeCheck, CalendarDays, Package, TriangleAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductCard } from "@/components/product/product-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type {
  ApiSuccess,
  CategorySummary,
  Paginated,
  PublicProduct,
  PublicSellerProfile,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

type SellerResult =
  | { kind: "ok"; seller: PublicSellerProfile }
  | { kind: "not-found" }
  | { kind: "error" };

async function fetchSeller(id: string): Promise<SellerResult> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/users/sellers/${encodeURIComponent(id)}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (res.status === 404) return { kind: "not-found" };
    if (!res.ok) return { kind: "error" };
    const body = (await res.json()) as ApiSuccess<PublicSellerProfile>;
    return body?.data ? { kind: "ok", seller: body.data } : { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

async function fetchSellerProducts(id: string): Promise<PublicProduct[]> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/products?sellerId=${encodeURIComponent(id)}&sort=recent&page=1&pageSize=24`,
      { cache: "no-store", headers: { Accept: "application/json" } },
    );
    if (!res.ok) return [];
    const body = (await res.json()) as ApiSuccess<Paginated<PublicProduct>>;
    return body?.data?.data ?? [];
  } catch {
    return [];
  }
}

async function fetchCategoryNames(): Promise<Map<string, string>> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/categories`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return new Map();
    const body = (await res.json()) as ApiSuccess<CategorySummary[]>;
    return new Map((body?.data ?? []).map((c) => [c.id, c.name]));
  } catch {
    return new Map();
  }
}

const dateFormatter = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const result = await fetchSeller(id);
  if (result.kind !== "ok") return { title: "Seller not found" };
  return {
    title: result.seller.name,
    description: result.seller.bio ?? `Products by ${result.seller.name} on PixelMart`,
  };
}

export default async function SellerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [result, products, categoryNames] = await Promise.all([
    fetchSeller(id),
    fetchSellerProducts(id),
    fetchCategoryNames(),
  ]);

  if (result.kind === "not-found") notFound();

  if (result.kind === "error") {
    return (
      <div className="mx-auto flex w-full max-w-[1320px] flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
        <TriangleAlert className="size-10 text-destructive" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Could not load this seller</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          The marketplace API is not reachable right now. Please try again in a moment.
        </p>
        <Link href="/explore" className={cn(buttonVariants({ variant: "outline" }), "mt-6")}>
          Back to Explore
        </Link>
      </div>
    );
  }

  const seller = result.seller;

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
      <Card>
        <CardContent className="flex flex-col gap-5 px-6 py-6 sm:flex-row sm:items-center">
          {seller.image ? (
            <Image
              src={seller.image}
              alt={seller.name}
              width={88}
              height={88}
              className="size-22 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="flex size-22 shrink-0 items-center justify-center rounded-full bg-secondary text-2xl font-bold text-primary">
              {initialsFor(seller.name) || "S"}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <span className="truncate">{seller.name}</span>
              <BadgeCheck className="size-6 shrink-0 text-primary" aria-label="Verified seller" />
            </h1>
            {seller.bio ? (
              <p className="mt-1.5 max-w-2xl whitespace-pre-line text-muted-foreground">{seller.bio}</p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Package className="size-4" aria-hidden />
                {seller.productCount} approved {seller.productCount === 1 ? "product" : "products"}
              </span>
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-4" aria-hidden />
                Member since {dateFormatter.format(new Date(seller.createdAt))}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <h2 className="mt-10 text-xl font-bold tracking-tight">Products by {seller.name}</h2>

      {products.length === 0 ? (
        <div className="mt-4 rounded-xl border bg-card px-6 py-12 text-center">
          <Package className="mx-auto size-10 text-muted-foreground" aria-hidden />
          <p className="mt-3 font-medium">No approved products yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            This seller hasn&apos;t published anything approved on PixelMart yet.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} categoryName={categoryNames.get(product.categoryId)} />
          ))}
        </div>
      )}
    </div>
  );
}

import { Shapes, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { CardAddToCart } from "@/components/product/card-add-to-cart";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { PublicProduct } from "@/lib/types";
import { cn } from "@/lib/utils";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

interface ProductCardProps {
  product: PublicProduct;
  categoryName?: string;
}

/**
 * Marketplace product card: equal heights (flex column + mt-auto footer),
 * fixed `aspect-[4/3]` imagery, hover lift. Safe for public lists —
 * the S12 DTO carries no storage keys or moderation fields.
 */
export function ProductCard({ product, categoryName }: ProductCardProps) {
  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice >= 0 &&
    product.discountPrice < product.price;
  const discountPercent =
    hasDiscount && product.price > 0
      ? Math.round((1 - product.discountPrice! / product.price) * 100)
      : 0;
  const coverImage = product.images[0];

  return (
    <Card className="group flex h-full flex-col overflow-hidden py-0 transition duration-200 hover:-translate-y-1 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary">
        {coverImage ? (
          <Image
            src={coverImage}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <Shapes className="size-12" aria-hidden />
          </div>
        )}
        {hasDiscount ? (
          <Badge className="absolute top-3 left-3">-{discountPercent}%</Badge>
        ) : null}
      </div>

      <CardContent className="flex flex-1 flex-col px-4 pt-4">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-primary">{categoryName ?? "Digital Assets"}</span>
          <span aria-hidden>·</span>
          <span className="font-mono uppercase">{product.fileType}</span>
        </p>

        <h3 className="mt-1.5 line-clamp-2 text-base font-semibold">
          <Link href={`/products/${product.id}`} className="transition-colors hover:text-primary">
            {product.name}
          </Link>
        </h3>

        {product.ratingCount > 0 ? (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Star className="size-4 fill-warning text-warning" aria-hidden />
            <span className="font-medium text-foreground">{product.avgRating.toFixed(1)}</span>
            <span>({product.ratingCount})</span>
          </p>
        ) : (
          <p className="mt-1.5">
            <Badge variant="secondary">New</Badge>
          </p>
        )}

        {product.seller ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-primary">
              {initialsFor(product.seller.name) || "P"}
            </span>
            <span className="truncate">{product.seller.name}</span>
          </p>
        ) : null}

        <div className="mt-auto flex items-baseline gap-2 pt-4">
          {hasDiscount ? (
            <>
              <span className="text-lg font-bold text-primary">
                {currency.format(product.discountPrice!)}
              </span>
              <span className="text-sm text-muted-foreground line-through">
                {currency.format(product.price)}
              </span>
            </>
          ) : (
            <span className="text-lg font-bold">{currency.format(product.price)}</span>
          )}
        </div>
      </CardContent>

      <CardFooter className="flex gap-2 px-4 pt-0 pb-4">
        <Link
          href={`/products/${product.id}`}
          className={cn(buttonVariants({ variant: "outline" }), "flex-1")}
        >
          View Details
        </Link>
        <CardAddToCart
          item={{
            productId: product.id,
            name: product.name,
            image: coverImage ?? null,
            price: product.price,
            discountPrice: product.discountPrice,
            fileType: product.fileType,
          }}
        />
      </CardFooter>
    </Card>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border bg-card" aria-hidden>
      <Skeleton className="aspect-[4/3] w-full rounded-none" />
      <div className="flex flex-1 flex-col gap-3 px-4 py-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="mt-auto h-9 w-full" />
      </div>
    </div>
  );
}

"use client";

import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  effectiveCartPrice,
  formatMoney,
  useCart,
} from "@/lib/cart";
import { cn } from "@/lib/utils";

/** Cart page (C14): localStorage-backed lines with quantity steppers and a totals card. */
export function CartPage() {
  const { items, hydrated, subtotal, discount, total, removeItem, setQuantity, clearCart } =
    useCart();

  if (!hydrated) {
    return (
      <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8" aria-busy>
        <Skeleton className="h-9 w-40" />
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-[1320px] flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
        <ShoppingCart className="size-12 text-muted-foreground" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Your cart is empty</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          Browse UI kits, icon packs, templates and more — add anything you like and check out
          when you&apos;re ready. No account needed to fill your cart.
        </p>
        <Link href="/explore" className={cn(buttonVariants(), "mt-6")}>
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight">Your cart</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {items.length} {items.length === 1 ? "product" : "products"}
      </p>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card>
          <CardContent className="divide-y px-0 py-0">
            {items.map((item) => {
              const unitPrice = effectiveCartPrice(item);
              const hasDiscount = unitPrice < item.price;
              return (
                <div key={item.productId} className="flex gap-4 px-5 py-4">
                  <div className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-lg bg-secondary">
                    {item.image ? (
                      <Image src={item.image} alt={item.name} fill sizes="96px" className="object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-muted-foreground uppercase">
                        {item.fileType || "File"}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/products/${item.productId}`}
                      className="line-clamp-1 font-semibold hover:text-primary"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground uppercase">
                      {item.fileType}
                    </p>
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className={cn("font-semibold", hasDiscount && "text-primary")}>
                        {formatMoney(unitPrice)}
                      </span>
                      {hasDiscount ? (
                        <span className="text-sm text-muted-foreground line-through">
                          {formatMoney(item.price)}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex items-center rounded-lg border">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label={`Decrease quantity of ${item.name}`}
                          onClick={() => setQuantity(item.productId, item.quantity - 1)}
                        >
                          <Minus className="size-4" aria-hidden />
                        </Button>
                        <span className="w-8 text-center text-sm font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label={`Increase quantity of ${item.name}`}
                          disabled={item.quantity >= 99}
                          onClick={() => setQuantity(item.productId, item.quantity + 1)}
                        >
                          <Plus className="size-4" aria-hidden />
                        </Button>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          removeItem(item.productId);
                          toast.success("Removed from cart", { description: item.name });
                        }}
                      >
                        <Trash2 aria-hidden />
                        Remove
                      </Button>
                    </div>
                  </div>

                  <p className="shrink-0 font-semibold tabular-nums">
                    {formatMoney(unitPrice * item.quantity)}
                  </p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Order summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatMoney(subtotal)}</span>
            </div>
            {discount > 0 ? (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Discount</span>
                <span className="font-medium text-success tabular-nums">−{formatMoney(discount)}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between border-t pt-3 text-base font-bold">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(total)}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Prices are revalidated by the server at checkout — the final amount is confirmed
              before you pay.
            </p>
            <Link href="/checkout" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
              Proceed to checkout
            </Link>
            <Link
              href="/explore"
              className={cn(buttonVariants({ variant: "outline" }), "w-full")}
            >
              Continue shopping
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full text-muted-foreground hover:text-destructive"
              onClick={() => {
                clearCart();
                toast.success("Cart cleared");
              }}
            >
              Clear cart
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

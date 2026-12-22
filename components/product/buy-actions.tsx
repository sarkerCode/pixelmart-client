"use client";

import { ShoppingCart, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useCart, type CartAddItem } from "@/lib/cart";

/**
 * Buy Now / Add to Cart (C14). The cart is guest-allowed, so both actions
 * work signed out: Add to Cart just adds; Buy Now adds and goes to the
 * protected checkout (which redirects guests to login with
 * `returnTo=/checkout`). Prices shown in the cart are snapshots —
 * the server revalidates them at order creation (S13).
 */
export function BuyActions({ item }: { item: CartAddItem }) {
  const router = useRouter();
  const { addItem } = useCart();

  function onAddToCart() {
    addItem(item);
    toast.success("Added to cart", { description: item.name });
  }

  function onBuyNow() {
    addItem(item);
    router.push("/checkout");
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button type="button" size="lg" className="flex-1" onClick={onBuyNow}>
        <Zap aria-hidden />
        Buy Now
      </Button>
      <Button type="button" size="lg" variant="outline" className="flex-1" onClick={onAddToCart}>
        <ShoppingCart aria-hidden />
        Add to Cart
      </Button>
    </div>
  );
}

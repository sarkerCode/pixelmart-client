"use client";

import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useCart, type CartAddItem } from "@/lib/cart";

/** Compact guest-allowed add-to-cart button for product cards (C14). */
export function CardAddToCart({ item }: { item: CartAddItem }) {
  const { addItem } = useCart();

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={`Add ${item.name} to cart`}
      title="Add to cart"
      onClick={() => {
        addItem(item);
        toast.success("Added to cart", { description: item.name });
      }}
    >
      <ShoppingCart aria-hidden />
    </Button>
  );
}

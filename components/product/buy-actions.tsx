"use client";

import { ShoppingCart, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth-client";

/**
 * Buy Now / Add to Cart. Guests are sent to login with `returnTo` back to
 * this product; the cart and checkout flows are the next checkpoints
 * (C14/C15), so signed-in actions are acknowledged, not faked.
 */
export function BuyActions({ productId, productName }: { productId: string; productName: string }) {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  function ensureSignedIn(): boolean {
    if (isPending) return false;
    if (!session?.user) {
      toast.info("Sign in to continue");
      router.push(`/login?returnTo=${encodeURIComponent(`/products/${productId}`)}`);
      return false;
    }
    return true;
  }

  function onAddToCart() {
    if (!ensureSignedIn()) return;
    toast.info("Your cart arrives in the next step of the build");
  }

  function onBuyNow() {
    if (!ensureSignedIn()) return;
    toast.info("Checkout arrives in the next step of the build");
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button type="button" size="lg" className="flex-1" onClick={onBuyNow} disabled={isPending}>
        <Zap aria-hidden />
        Buy Now
      </Button>
      <Button
        type="button"
        size="lg"
        variant="outline"
        className="flex-1"
        onClick={onAddToCart}
        disabled={isPending}
      >
        <ShoppingCart aria-hidden />
        Add to Cart
      </Button>
      <span className="sr-only">{productName}</span>
    </div>
  );
}

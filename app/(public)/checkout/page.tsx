import type { Metadata } from "next";

import { CheckoutPage } from "@/components/cart/checkout-page";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutRoute() {
  return <CheckoutPage />;
}

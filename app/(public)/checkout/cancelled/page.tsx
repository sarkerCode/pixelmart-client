import type { Metadata } from "next";

import { PaymentResult } from "@/components/cart/payment-result";

export const metadata: Metadata = { title: "Payment cancelled" };

export default async function CheckoutCancelledPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = params.orderId;
  const orderId = (Array.isArray(raw) ? raw[0] : raw) ?? null;
  return <PaymentResult kind="cancelled" orderId={orderId} />;
}

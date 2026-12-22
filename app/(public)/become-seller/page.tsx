import type { Metadata } from "next";

import { BecomeSeller } from "@/components/seller/become-seller";

export const metadata: Metadata = { title: "Become a Seller" };

export default function BecomeSellerPage() {
  return <BecomeSeller />;
}

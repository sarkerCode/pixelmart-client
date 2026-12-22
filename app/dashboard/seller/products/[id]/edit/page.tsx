import { SellerProductEdit } from "@/components/dashboard/seller-product-edit";

export default async function SellerProductEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SellerProductEdit productId={id} />;
}

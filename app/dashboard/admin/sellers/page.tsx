import { redirect } from "next/navigation";

/** Requirement route name; the admin UI lives under seller-applications. */
export default function AdminSellersPage() {
  redirect("/dashboard/admin/seller-applications");
}

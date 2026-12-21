import type { ReactNode } from "react";

import { RoleGuard } from "@/components/auth/role-guard";

export default function SellerDashboardLayout({ children }: { children: ReactNode }) {
  return <RoleGuard allowedRole="seller">{children}</RoleGuard>;
}

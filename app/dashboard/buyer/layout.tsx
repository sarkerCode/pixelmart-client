import type { ReactNode } from "react";

import { RoleGuard } from "@/components/auth/role-guard";

export default function BuyerDashboardLayout({ children }: { children: ReactNode }) {
  return <RoleGuard allowedRole="buyer">{children}</RoleGuard>;
}

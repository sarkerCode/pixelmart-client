import type { ReactNode } from "react";

import { AuthProfileProvider } from "@/components/auth/auth-profile-provider";
import { DashboardAuthShell } from "@/components/auth/dashboard-auth-shell";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProfileProvider>
      <DashboardAuthShell>{children}</DashboardAuthShell>
    </AuthProfileProvider>
  );
}

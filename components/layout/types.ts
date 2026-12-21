export type ShellUserRole = "buyer" | "seller" | "admin";

/**
 * Minimal user shape the shells need. Real session wiring arrives at
 * C5/C8; until then layouts render in guest mode (user = null/undefined).
 */
export interface ShellUser {
  name?: string;
  email?: string;
  image?: string | null;
  role: ShellUserRole;
}

export const roleDashboardHref: Record<ShellUserRole, string> = {
  buyer: "/dashboard/buyer",
  seller: "/dashboard/seller",
  admin: "/dashboard/admin",
};

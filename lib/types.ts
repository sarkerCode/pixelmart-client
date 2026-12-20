/** Shared API/domain types mirroring the server models (S5). */

export type UserRole = "buyer" | "seller" | "admin";
export type UserStatus = "active" | "blocked";
export type ProductStatus = "pending" | "approved" | "rejected" | "archived";
export type PaymentStatus = "pending" | "paid" | "failed";
export type OrderStatus = "pending" | "completed" | "cancelled";
export type SellerApplicationStatus = "pending" | "approved" | "rejected";

/** Server success envelope: `{ success: true, message, data }`. */
export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
}

/** Server error envelope: `{ success: false, message }`. */
export interface ApiErrorBody {
  success: false;
  message: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiErrorBody;

/** S12 pagination shape: `{ data, total, page, pageSize, totalPages }`. */
export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Public-safe user fields (never password/session material). */
export interface UserSummary {
  id: string;
  name: string;
  email?: string;
  image?: string | null;
  role: UserRole;
  status: UserStatus;
  phone?: string | null;
  bio?: string | null;
}

/** Public seller profile summary (S7) plus home "creators" aggregation fields (S12). */
export interface SellerSummary {
  id: string;
  name: string;
  image?: string | null;
  bio?: string | null;
  productCount?: number;
  totalSales?: number;
}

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
  createdAt?: string;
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

/** Category DTO (S8). */
export interface CategorySummary {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Public product DTO (S12): mirrors the server's public shape, which
 * deliberately omits `storageKey` and `rejectionReason`.
 */
export interface PublicProduct {
  id: string;
  name: string;
  description: string;
  shortDescription: string | null;
  images: string[];
  status: ProductStatus;
  sellerId: string;
  seller: SellerSummary | null;
  categoryId: string;
  price: number;
  discountPrice: number | null;
  tags: string[];
  fileType: string;
  fileSize: number;
  totalSales: number;
  avgRating: number;
  ratingCount: number;
  createdAt: string;
  updatedAt: string;
}

/** Home creators aggregation row (S12). */
export interface HomeCreator {
  id: string;
  name: string;
  image: string | null;
  productCount: number;
  totalSales: number;
}

/** Latest-review row on the home feed (S12). */
export interface HomeLatestReview {
  id: string;
  buyerId: string;
  buyer: SellerSummary | null;
  productId: string;
  product: { id: string; name: string };
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Cart line snapshot (C14): product fields captured at add time so the
 * cart renders offline/from localStorage. Prices here are display-only —
 * checkout revalidates everything server-side (S13).
 */
export interface CartItem {
  productId: string;
  name: string;
  image: string | null;
  price: number;
  discountPrice: number | null;
  fileType: string;
  quantity: number;
}

/** Product summary embedded in an S13 order item. */
export interface OrderItemProduct {
  id: string;
  name: string;
  image: string | null;
  fileType: string;
}

/** Order item DTO (S13): price is the snapshotted effective unit price. */
export interface OrderItem {
  productId: string;
  sellerId: string;
  price: number;
  quantity: number;
  product: OrderItemProduct | null;
}

/** Order DTO (S13). */
export interface Order {
  id: string;
  buyerId: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  paidAt: string | null;
  /** Latest paid gateway transaction id (C19), or null when unpaid. */
  transactionId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Stripe checkout-session creation response (S14, C15): redirect to `url`. */
export interface CheckoutSession {
  orderId: string;
  sessionId: string;
  url: string;
}

/** Review buyer summary embedded by S15 review DTOs. */
export interface ReviewBuyer {
  id: string;
  name: string;
  image: string | null;
}

/** Review DTO (S15): public list shape; `/me` adds product + removal fields. */
export interface ProductReview {
  id: string;
  buyerId: string;
  buyer: ReviewBuyer | null;
  productId: string;
  product?: { id: string; name: string } | null;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
  removedAt?: string | null;
  removalReason?: string | null;
}

/** `GET /api/reviews/product/:id` payload (S15). */
export interface ProductReviewsPage {
  reviews: ProductReview[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

/** Public seller profile DTO (S7): no email/phone exposure. */
export interface PublicSellerProfile {
  id: string;
  name: string;
  image: string | null;
  bio: string | null;
  role: UserRole;
  createdAt: string;
  productCount: number;
}

/** Seller application DTO (S9). */
export interface SellerApplication {
  id: string;
  userId: string;
  storeName: string;
  storeDescription: string;
  status: SellerApplicationStatus;
  reason: string | null;
  createdAt: string;
  updatedAt: string;
}

/** One recently purchased (downloadable) item on the buyer overview. */
export interface RecentDownload {
  orderId: string;
  productId: string;
  productName: string | null;
  fileType: string | null;
  purchasedAt: string;
}

/** Buyer dashboard stats (S16). */
export interface BuyerStats {
  purchases: number;
  totalSpent: number;
  downloadableCount: number;
  reviewCount: number;
  recentPurchases: Order[];
  recentDownloads: RecentDownload[];
}

/** Seller dashboard stats (S16). */
export interface SellerStats {
  productsByStatus: {
    pending: number;
    approved: number;
    rejected: number;
    archived: number;
    total: number;
  };
  totalSales: number;
  grossEarnings: number;
  commission: number;
  netEarnings: number;
  avgRating: number;
  monthlySales: { month: string; label: string; units: number; gross: number }[];
  bestSellers: {
    productId: string;
    name: string;
    image: string | null;
    units: number;
    revenue: number;
  }[];
}

/** Seller-owned product DTO (S10): includes storageKey + rejectionReason. */
export interface SellerProduct {
  id: string;
  name: string;
  description: string;
  shortDescription: string | null;
  images: string[];
  status: ProductStatus;
  sellerId: string;
  /** Admin-only enrichment (seller name/email); absent on seller DTOs. */
  seller?: { id: string; name: string; email: string } | null;
  categoryId: string;
  price: number;
  discountPrice: number | null;
  tags: string[];
  fileType: string;
  fileSize: number;
  storageKey: string;
  totalSales: number;
  avgRating: number;
  ratingCount: number;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `GET /api/products/me` payload (S10). */
export interface SellerProductsPage {
  products: SellerProduct[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

/** Seller sales line (C24 companion endpoint). */
export interface SellerSale {
  orderId: string;
  date: string;
  productId: string;
  product: { name: string; image: string | null } | null;
  quantity: number;
  price: number;
  gross: number;
  commission: number;
  net: number;
}

/** `GET /api/stats/seller/sales` payload (C24). */
export interface SellerSalesPage {
  sales: SellerSale[];
  totals: { lines: number; units: number; gross: number; commission: number; net: number };
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

/** Admin payment row (C29): safe validation fields only. */
export interface AdminPayment {
  id: string;
  orderId: string;
  transactionId: string;
  gateway: string;
  amount: number;
  status: PaymentStatus;
  validatedAt: string | null;
  createdAt: string;
  order: {
    id: string;
    buyerId: string;
    buyer?: { id: string; name: string; email: string } | null;
    total: number;
    paymentStatus: PaymentStatus;
    orderStatus: OrderStatus;
  } | null;
}

/** Admin payments list payload (C29). */
export interface AdminPaymentsPage {
  payments: AdminPayment[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

/** Admin product list payload (S11, seller DTO shape). */
export interface AdminProductsPage {
  products: SellerProduct[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

/** Order with the admin-only buyer summary (C28). */
export interface AdminOrder extends Order {
  buyer?: { id: string; name: string; email: string } | null;
}

/** Admin order list payload (C28). */
export interface AdminOrdersPage {
  orders: AdminOrder[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

/** Admin user list row (S7 `GET /api/users`). */
export interface AdminUsersPage {
  users: UserSummary[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

/** Seller application with applicant summary (S9 admin list/detail). */
export interface AdminSellerApplication extends SellerApplication {
  user?: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  } | null;
}

/** Admin seller-application list payload (S9). */
export interface AdminSellerApplicationsPage {
  applications: AdminSellerApplication[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

/** Admin dashboard stats (S16). */
export interface AdminStats {
  usersByRole: { buyer: number; seller: number; admin: number; total: number };
  totalProducts: number;
  pendingProducts: number;
  productsByStatus: Record<string, number>;
  totalOrders: number;
  verifiedRevenue: number;
  monthlyRevenue: { month: string; label: string; revenue: number }[];
  monthlySales: { month: string; label: string; orders: number; units: number }[];
  monthlyRegistrations: { month: string; label: string; count: number }[];
  categoryDistribution: {
    categoryId: string;
    name: string;
    isActive: boolean;
    productCount: number;
  }[];
}

/** `GET /api/home` payload (S12). */
export interface HomeFeeds {
  featured: PublicProduct[];
  trending: PublicProduct[];
  recent: PublicProduct[];
  creators: HomeCreator[];
  latestReviews: HomeLatestReview[];
}

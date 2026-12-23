import { upload } from "@vercel/blob/client";

import { API_BASE_URL, apiPost, getBearerToken } from "@/lib/api";

/**
 * Shared seller product-form pieces (B12 extraction from the add/edit
 * forms): pure validation/formatting plus the two network uploads
 * (ImgBB preview proxy + direct private-Blob product file). Client-only
 * — the Blob read-write token never reaches the browser (S10 passthrough).
 */

export const MAX_PRODUCT_FILE_BYTES = 100 * 1024 * 1024; // mirrors server S10 cap
export const MAX_PREVIEW_IMAGES = 10;

export const productSelectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"] as const;
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "product"
  );
}

export function fileExtension(filename: string): string {
  const match = /\.([^.]+)$/.exec(filename.trim());
  return match?.[1]?.toLowerCase() ?? "";
}

/** Returns the field error for a picked product file, or null if usable. */
export function validateProductFileSelection(file: File): string | null {
  if (file.size === 0) return "The selected file is empty.";
  if (file.size > MAX_PRODUCT_FILE_BYTES) {
    return `File is ${formatBytes(file.size)} — the maximum is ${formatBytes(MAX_PRODUCT_FILE_BYTES)}.`;
  }
  return null;
}

export interface ProductFieldValues {
  name: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  price: string;
  discountPrice: string;
  tags: string;
  fileType: string;
}

export type ProductFieldErrors = Partial<
  Record<keyof ProductFieldValues, string>
>;

/** Field rules shared by the add and edit forms (identical messages). */
export function validateProductFields(values: ProductFieldValues): ProductFieldErrors {
  const errors: ProductFieldErrors = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  else if (values.name.trim().length > 200) errors.name = "Name is too long (200 max).";
  if (values.shortDescription.trim().length > 300) {
    errors.shortDescription = "Keep it under 300 characters.";
  }
  if (!values.description.trim()) errors.description = "Description is required.";
  if (!values.categoryId) errors.categoryId = "Choose a category.";
  const parsedPrice = Number(values.price);
  if (!values.price.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
    errors.price = "Enter a valid price (0 or more).";
  }
  if (values.discountPrice.trim()) {
    const parsedDiscount = Number(values.discountPrice);
    if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0) {
      errors.discountPrice = "Enter a valid discount price (0 or more).";
    } else if (Number.isFinite(parsedPrice) && parsedDiscount >= parsedPrice) {
      errors.discountPrice = "Discount price must be less than the regular price.";
    }
  }
  const tagList = values.tags.split(",").map((t) => t.trim()).filter(Boolean);
  if (tagList.length > 20) errors.tags = "Up to 20 tags.";
  else if (tagList.some((t) => t.length > 50)) {
    errors.tags = "Each tag must be 50 characters or less.";
  }
  if (!values.fileType.trim()) errors.fileType = "File type is required (e.g. zip).";
  return errors;
}

interface UploadResponse {
  success: boolean;
  message?: string;
  data: { url: string };
}

/** Uploads compressed preview files via the ImgBB proxy; returns URLs. */
export async function uploadPreviewImages(files: File[]): Promise<string[]> {
  const urls: string[] = [];
  for (const file of files) {
    const form = new FormData();
    form.append("image", file);
    const uploaded = await apiPost<UploadResponse>("/api/uploads/imgbb", form);
    urls.push(uploaded.data.url);
  }
  return urls;
}

/**
 * Uploads the product file DIRECTLY to private Vercel Blob via the S10
 * seller-token endpoint (short-lived client token fetched by the SDK
 * from the passthrough — the read-write token never reaches the
 * browser). Returns the stored pathname (`storageKey`).
 */
export async function uploadProductFileToBlob(args: {
  sellerId: string;
  productName: string;
  fileType: string;
  file: File;
  onProgress?: (percentage: number) => void;
}): Promise<string> {
  const { sellerId, productName, fileType, file, onProgress } = args;
  const ext = fileExtension(file.name) || slugify(fileType.trim()) || "bin";
  const pathname = `products/${sellerId}/${slugify(productName)}-${Date.now()}.${ext}`;
  const token = await getBearerToken();
  const blob = await upload(pathname, file, {
    access: "private",
    handleUploadUrl: `${API_BASE_URL}/api/uploads/blob-token`,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    contentType: file.type || undefined,
    onUploadProgress: (progress) =>
      onProgress?.(Math.round(progress.percentage)),
  });
  return blob.pathname;
}

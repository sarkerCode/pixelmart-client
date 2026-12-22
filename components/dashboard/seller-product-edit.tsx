"use client";

import { upload } from "@vercel/blob/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileArchive, ImagePlus, Loader2, TriangleAlert, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  API_BASE_URL,
  apiGet,
  apiPatch,
  apiPost,
  ApiError,
  getBearerToken,
} from "@/lib/api";
import { compressProfileImage } from "@/lib/image-compression";
import type { ApiSuccess, CategorySummary, SellerProduct } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MAX_IMAGES = 10;

interface UploadResponse {
  success: boolean;
  message?: string;
  data: { url: string };
}

type FieldErrors = Partial<
  Record<
    | "name"
    | "shortDescription"
    | "description"
    | "categoryId"
    | "price"
    | "discountPrice"
    | "tags"
    | "fileType"
    | "productFile",
    string
  >
>;

function formatBytes(bytes: number): string {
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

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "product"
  );
}

function fileExtension(filename: string): string {
  const match = /\.([^.]+)$/.exec(filename.trim());
  return match?.[1]?.toLowerCase() ?? "";
}

const selectClass =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition-colors focus:border-ring disabled:opacity-50";

/**
 * Seller edit-product form (C23): prefills from S10 `GET /api/products/me/:id`;
 * saving ANY content change sends the product back to `pending` for
 * re-review (server-enforced, S10) — announced in the notice banner.
 * Previews: existing URLs removable + new uploads appended via the ImgBB
 * proxy. Product file: optional replacement via direct private-Blob
 * upload (S10 passthrough); otherwise the current file/size are kept.
 */
export function SellerProductEdit({ productId }: { productId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const productFileRef = useRef<HTMLInputElement>(null);
  const previewsRef = useRef<HTMLInputElement>(null);
  const prefilledFor = useRef<string | null>(null);

  const [name, setName] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("");
  const [discountPrice, setDiscountPrice] = useState("");
  const [tags, setTags] = useState("");
  const [fileType, setFileType] = useState("");

  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newPreviewFiles, setNewPreviewFiles] = useState<File[]>([]);
  const [newPreviewUrls, setNewPreviewUrls] = useState<string[]>([]);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const busy = stage !== null;

  const productQuery = useQuery({
    queryKey: ["seller-product", productId],
    queryFn: () => apiGet<ApiSuccess<SellerProduct>>(`/api/products/me/${productId}`),
    retry: false,
  });
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiSuccess<CategorySummary[]>>("/api/categories"),
  });
  const categories = categoriesQuery.data?.data ?? [];
  const product = productQuery.data?.data ?? null;

  useEffect(() => {
    if (product && prefilledFor.current !== product.id) {
      prefilledFor.current = product.id;
      setName(product.name);
      setShortDescription(product.shortDescription ?? "");
      setDescription(product.description);
      setCategoryId(product.categoryId);
      setPrice(String(product.price));
      setDiscountPrice(product.discountPrice !== null ? String(product.discountPrice) : "");
      setTags(product.tags.join(", "));
      setFileType(product.fileType);
      setExistingImages(product.images);
    }
  }, [product]);

  if (productQuery.isPending) {
    return (
      <div className="space-y-6" aria-busy>
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-96 w-full max-w-3xl" />
      </div>
    );
  }

  if (productQuery.isError || !product) {
    return (
      <div className="space-y-6">
        <Link href="/dashboard/seller/products" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft aria-hidden />
          Back to my products
        </Link>
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <TriangleAlert className="size-10 text-destructive" aria-hidden />
            <p className="mt-3 font-semibold">Couldn&apos;t load this product</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {productQuery.error instanceof ApiError
                ? productQuery.error.message
                : "Something went wrong while loading the product."}
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void productQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const archived = product.status === "archived";
  const currentProduct = product;

  function onReplacementSelected(file: File | undefined) {
    if (!file) return;
    if (file.size === 0) {
      setFieldErrors((prev) => ({ ...prev, productFile: "The selected file is empty." }));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        productFile: `File is ${formatBytes(file.size)} — the maximum is ${formatBytes(MAX_FILE_BYTES)}.`,
      }));
      return;
    }
    setReplacementFile(file);
    setFieldErrors((prev) => ({ ...prev, productFile: undefined }));
  }

  async function onNewPreviewsSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    if (existingImages.length + newPreviewFiles.length + files.length > MAX_IMAGES) {
      toast.error(`Up to ${MAX_IMAGES} images total.`);
      return;
    }
    try {
      const compressed: File[] = [];
      for (const file of Array.from(files)) {
        compressed.push(await compressProfileImage(file));
      }
      setNewPreviewFiles((prev) => [...prev, ...compressed]);
      setNewPreviewUrls((prev) => [...prev, ...compressed.map((f) => URL.createObjectURL(f))]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not use one of those images.");
    }
  }

  function removeNewPreview(index: number) {
    setNewPreviewUrls((prev) => {
      const url = prev[index];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, i) => i !== index);
    });
    setNewPreviewFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function validate(): boolean {
    const errors: FieldErrors = {};
    if (!name.trim()) errors.name = "Name is required.";
    else if (name.trim().length > 200) errors.name = "Name is too long (200 max).";
    if (shortDescription.trim().length > 300) errors.shortDescription = "Keep it under 300 characters.";
    if (!description.trim()) errors.description = "Description is required.";
    if (!categoryId) errors.categoryId = "Choose a category.";
    const parsedPrice = Number(price);
    if (!price.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      errors.price = "Enter a valid price (0 or more).";
    }
    if (discountPrice.trim()) {
      const parsedDiscount = Number(discountPrice);
      if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0) {
        errors.discountPrice = "Enter a valid discount price (0 or more).";
      } else if (Number.isFinite(parsedPrice) && parsedDiscount >= parsedPrice) {
        errors.discountPrice = "Discount price must be less than the regular price.";
      }
    }
    const tagList = tags.split(",").map((t) => t.trim()).filter(Boolean);
    if (tagList.length > 20) errors.tags = "Up to 20 tags.";
    else if (tagList.some((t) => t.length > 50)) errors.tags = "Each tag must be 50 characters or less.";
    if (!fileType.trim()) errors.fileType = "File type is required (e.g. zip).";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || archived) return;
    if (!validate()) return;
    setFormError(null);

    try {
      const uploadedPreviews: string[] = [];
      if (newPreviewFiles.length > 0) {
        setStage("Uploading preview images…");
        for (const file of newPreviewFiles) {
          const form = new FormData();
          form.append("image", file);
          const uploaded = await apiPost<UploadResponse>("/api/uploads/imgbb", form);
          uploadedPreviews.push(uploaded.data.url);
        }
      }

      let storageKey: string | undefined;
      let fileSize: number | undefined;
      if (replacementFile) {
        setStage("Uploading replacement file…");
        const ext = fileExtension(replacementFile.name) || slugify(fileType.trim()) || "bin";
        const pathname = `products/${currentProduct.sellerId}/${slugify(name)}-${Date.now()}.${ext}`;
        const token = await getBearerToken();
        const blob = await upload(pathname, replacementFile, {
          access: "private",
          handleUploadUrl: `${API_BASE_URL}/api/uploads/blob-token`,
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          contentType: replacementFile.type || undefined,
          onUploadProgress: (progress) => setUploadProgress(Math.round(progress.percentage)),
        });
        storageKey = blob.pathname;
        fileSize = replacementFile.size;
        setUploadProgress(null);
      }

      setStage("Saving changes…");
      const tagList = tags.split(",").map((t) => t.trim()).filter(Boolean);
      await apiPatch<ApiSuccess<SellerProduct>>(`/api/products/${currentProduct.id}`, {
        name: name.trim(),
        description: description.trim(),
        shortDescription: shortDescription.trim(),
        images: [...existingImages, ...uploadedPreviews],
        categoryId,
        price: Number(price),
        discountPrice: discountPrice.trim() ? Number(discountPrice) : null,
        tags: tagList,
        fileType: fileType.trim(),
        ...(storageKey ? { storageKey, fileSize } : {}),
      });

      toast.success("Product updated", {
        description: "It is back to pending review and will go live once approved.",
      });
      void queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      void queryClient.invalidateQueries({ queryKey: ["seller-stats"] });
      router.push("/dashboard/seller/products");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not save your changes. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setStage(null);
      setUploadProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/seller/products"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 px-2")}
        >
          <ArrowLeft aria-hidden />
          Back to my products
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Edit product</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="truncate font-medium text-foreground">{product.name}</span>
          <Badge
            variant={
              product.status === "approved"
                ? "default"
                : product.status === "rejected"
                  ? "destructive"
                  : product.status === "archived"
                    ? "outline"
                    : "secondary"
            }
          >
            {product.status === "pending" ? "Pending review" : product.status}
          </Badge>
        </p>
      </div>

      <div
        role="note"
        className="flex max-w-3xl items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
      >
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
        <p>
          <span className="font-semibold">Saving edits sends this product back to pending
          review.</span>{" "}
          It disappears from the marketplace until an admin approves the new version.
          {product.status === "rejected" && product.rejectionReason
            ? ` Previous rejection reason: “${product.rejectionReason}”.`
            : ""}
        </p>
      </div>

      {archived ? (
        <Card className="max-w-3xl">
          <CardContent className="px-6 py-8 text-center text-sm text-muted-foreground">
            This product is archived and can&apos;t be edited. Contact support if you need it
            restored — or add it again as a new product.
          </CardContent>
        </Card>
      ) : (
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle>Product details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void onSubmit(e)} className="space-y-5" noValidate>
              <div className="space-y-2">
                <Label htmlFor="editName">Product name</Label>
                <Input
                  id="editName"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={200}
                  disabled={busy}
                  aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name ? <p className="text-sm text-destructive">{fieldErrors.name}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="editShort">Short description</Label>
                <Input
                  id="editShort"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  maxLength={300}
                  disabled={busy}
                  aria-invalid={Boolean(fieldErrors.shortDescription)}
                />
                {fieldErrors.shortDescription ? (
                  <p className="text-sm text-destructive">{fieldErrors.shortDescription}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="editDescription">Full description</Label>
                <Textarea
                  id="editDescription"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={6}
                  disabled={busy}
                  aria-invalid={Boolean(fieldErrors.description)}
                />
                {fieldErrors.description ? (
                  <p className="text-sm text-destructive">{fieldErrors.description}</p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="editCategory">Category</Label>
                  {categoriesQuery.isPending ? (
                    <Skeleton className="h-10 w-full" />
                  ) : (
                    <select
                      id="editCategory"
                      className={selectClass}
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      disabled={busy}
                      aria-invalid={Boolean(fieldErrors.categoryId)}
                    >
                      <option value="">Select a category</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                      {product.categoryId &&
                      !categories.some((c) => c.id === product.categoryId) ? (
                        <option value={product.categoryId}>Current category (inactive)</option>
                      ) : null}
                    </select>
                  )}
                  {fieldErrors.categoryId ? (
                    <p className="text-sm text-destructive">{fieldErrors.categoryId}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="editFileType">File type</Label>
                  <Input
                    id="editFileType"
                    value={fileType}
                    onChange={(e) => setFileType(e.target.value)}
                    maxLength={50}
                    disabled={busy}
                    aria-invalid={Boolean(fieldErrors.fileType)}
                  />
                  {fieldErrors.fileType ? (
                    <p className="text-sm text-destructive">{fieldErrors.fileType}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="editPrice">Price (USD)</Label>
                  <Input
                    id="editPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    disabled={busy}
                    aria-invalid={Boolean(fieldErrors.price)}
                  />
                  {fieldErrors.price ? <p className="text-sm text-destructive">{fieldErrors.price}</p> : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="editDiscount">Discount price (optional)</Label>
                  <Input
                    id="editDiscount"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value)}
                    disabled={busy}
                    placeholder="Leave empty for no discount"
                    aria-invalid={Boolean(fieldErrors.discountPrice)}
                  />
                  {fieldErrors.discountPrice ? (
                    <p className="text-sm text-destructive">{fieldErrors.discountPrice}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="editTags">Tags (comma-separated)</Label>
                <Input
                  id="editTags"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  disabled={busy}
                  aria-invalid={Boolean(fieldErrors.tags)}
                />
                {fieldErrors.tags ? <p className="text-sm text-destructive">{fieldErrors.tags}</p> : null}
              </div>

              {/* Product file (optional replacement) */}
              <div className="space-y-2">
                <Label>Product file (optional replacement)</Label>
                <input
                  ref={productFileRef}
                  type="file"
                  className="sr-only"
                  aria-label="Replacement product file"
                  disabled={busy}
                  onChange={(e) => {
                    onReplacementSelected(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed px-4 py-4">
                  <FileArchive className="size-8 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    {replacementFile ? (
                      <p className="truncate text-sm font-medium">
                        {replacementFile.name}{" "}
                        <span className="font-normal text-muted-foreground">
                          · {formatBytes(replacementFile.size)}
                        </span>
                      </p>
                    ) : (
                      <p className="truncate text-sm text-muted-foreground">
                        Current file:{" "}
                        <span className="font-mono text-xs">
                          {product.storageKey.split("/").pop() ?? product.storageKey}
                        </span>{" "}
                        · {formatBytes(product.fileSize)} — leave unchanged unless replacing.
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => productFileRef.current?.click()}
                  >
                    {replacementFile ? "Replace file" : "Choose replacement"}
                  </Button>
                  {replacementFile ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => setReplacementFile(null)}
                    >
                      Cancel replacement
                    </Button>
                  ) : null}
                </div>
                {fieldErrors.productFile ? (
                  <p className="text-sm text-destructive">{fieldErrors.productFile}</p>
                ) : null}
              </div>

              {/* Preview images */}
              <div className="space-y-2">
                <Label>Preview images</Label>
                <input
                  ref={previewsRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  multiple
                  className="sr-only"
                  aria-label="New preview images"
                  disabled={busy}
                  onChange={(e) => {
                    void onNewPreviewsSelected(e.target.files);
                    e.target.value = "";
                  }}
                />
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed px-4 py-4">
                  <ImagePlus className="size-8 text-muted-foreground" aria-hidden />
                  <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                    Remove images below or add new ones (max {MAX_IMAGES} total).
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      busy || existingImages.length + newPreviewFiles.length >= MAX_IMAGES
                    }
                    onClick={() => previewsRef.current?.click()}
                  >
                    Add images
                  </Button>
                </div>
                {existingImages.length + newPreviewUrls.length > 0 ? (
                  <div className="flex flex-wrap gap-3">
                    {existingImages.map((url) => (
                      <span key={url} className="relative block size-24 overflow-hidden rounded-xl border">
                        <Image src={url} alt="Current preview" fill sizes="96px" className="object-cover" />
                        <button
                          type="button"
                          aria-label="Remove current preview"
                          disabled={busy}
                          onClick={() => setExistingImages((prev) => prev.filter((u) => u !== url))}
                          className="absolute top-1 right-1 rounded-full bg-background/90 p-1 text-foreground shadow-sm transition-colors hover:bg-background disabled:opacity-50"
                        >
                          <X className="size-3.5" aria-hidden />
                        </button>
                      </span>
                    ))}
                    {newPreviewUrls.map((url, index) => (
                      <span key={url} className="relative block size-24 overflow-hidden rounded-xl border">
                        <Image src={url} alt={`New preview ${index + 1}`} fill sizes="96px" className="object-cover" />
                        <button
                          type="button"
                          aria-label={`Remove new preview ${index + 1}`}
                          disabled={busy}
                          onClick={() => removeNewPreview(index)}
                          className="absolute top-1 right-1 rounded-full bg-background/90 p-1 text-foreground shadow-sm transition-colors hover:bg-background disabled:opacity-50"
                        >
                          <X className="size-3.5" aria-hidden />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              {formError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                >
                  {formError}
                </p>
              ) : null}

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden />
                    {stage ?? "Working…"}
                    {uploadProgress !== null ? ` ${uploadProgress}%` : ""}
                  </>
                ) : (
                  "Save changes (back to pending review)"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

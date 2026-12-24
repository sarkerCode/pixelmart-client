"use client";

import { useQuery } from "@tanstack/react-query";
import { FileArchive, ImagePlus, Loader2, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { useAuthProfile } from "@/components/auth/auth-profile-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { usePreviewImages } from "@/components/dashboard/use-preview-images";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import { compressProfileImage } from "@/lib/image-compression";
import {
  fileExtension,
  formatBytes,
  MAX_PREVIEW_IMAGES,
  MAX_PRODUCT_FILE_BYTES,
  productSelectClass,
  uploadPreviewImages,
  uploadProductFileToBlob,
  validateProductFields,
  validateProductFileSelection,
  type ProductFieldErrors,
} from "@/lib/product-form";
import type { ApiSuccess, CategorySummary } from "@/lib/types";

type FieldErrors = ProductFieldErrors &
  Partial<Record<"productFile" | "previews" | "thumbnail", string>>;

/**
 * Seller add-product form (C22): product fields + preview images (ImgBB
 * proxy, client-compressed) + the actual product file uploaded DIRECTLY
 * to private Vercel Blob via the S10 seller-token endpoint (short-lived
 * client token fetched by the SDK from our handleUploadUrl passthrough —
 * the read-write token never reaches the browser). Creates the product
 * forced to `pending` on the server (S10). If creation fails after the
 * Blob upload, the pathname is retained so a retry doesn't re-upload.
 */
export function SellerAddProduct() {
  const router = useRouter();
  const { profile } = useAuthProfile();
  const productFileRef = useRef<HTMLInputElement>(null);
  const previewsRef = useRef<HTMLInputElement>(null);
  const thumbnailRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("");
  const [discountPrice, setDiscountPrice] = useState("");
  const [tags, setTags] = useState("");
  const [fileType, setFileType] = useState("");

  const [productFile, setProductFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const previews = usePreviewImages();

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadedPathname, setUploadedPathname] = useState<string | null>(null);
  const busy = stage !== null;

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiSuccess<CategorySummary[]>>("/api/categories"),
  });
  const categories = categoriesQuery.data?.data ?? [];

  function onProductFileSelected(file: File | undefined) {
    if (!file) return;
    const selectionError = validateProductFileSelection(file);
    if (selectionError) {
      setFieldErrors((prev) => ({ ...prev, productFile: selectionError }));
      return;
    }
    setProductFile(file);
    setUploadedPathname(null);
    setFieldErrors((prev) => ({ ...prev, productFile: undefined }));
    const ext = fileExtension(file.name);
    if (ext) setFileType((current) => (current.trim() ? current : ext));
  }

  async function onThumbnailSelected(file: File | undefined) {
    if (!file) return;
    try {
      const compressed = await compressProfileImage(file);
      if (thumbnailUrl) URL.revokeObjectURL(thumbnailUrl);
      setThumbnailFile(compressed);
      setThumbnailUrl(URL.createObjectURL(compressed));
      setFieldErrors((prev) => ({ ...prev, thumbnail: undefined }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not use that image.");
    }
  }

  async function onPreviewsSelected(files: FileList | null) {
    const result = await previews.addFiles(files);
    if (result.ok) {
      setFieldErrors((prev) => ({ ...prev, previews: undefined }));
    } else if (result.kind === "limit") {
      setFieldErrors((prev) => ({ ...prev, previews: result.error }));
    }
  }

  function validate(): boolean {
    const errors: FieldErrors = validateProductFields({
      name,
      shortDescription,
      description,
      categoryId,
      price,
      discountPrice,
      tags,
      fileType,
    });
    if (!productFile && !uploadedPathname) errors.productFile = "Choose the product file to upload.";
    if (!thumbnailFile) errors.thumbnail = "Choose a thumbnail (cover) image."
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!profile?.id) {
      setFormError("Your seller profile is still loading — try again in a moment.");
      return;
    }
    if (!validate()) return;
    setFormError(null);

    try {
      // 1) Thumbnail (cover, stored first) + preview images via the ImgBB
      //    proxy (compressed client-side); combined count stays capped.
      let imageUrls: string[] = [];
      if (thumbnailFile) {
        setStage("Uploading thumbnail…");
        imageUrls = await uploadPreviewImages([thumbnailFile]);
      }
      if (previews.files.length > 0) {
        setStage("Uploading preview images…");
        const previewUrls = await uploadPreviewImages(
          previews.files.slice(0, MAX_PREVIEW_IMAGES - imageUrls.length),
        );
        imageUrls = [...imageUrls, ...previewUrls];
      }

      // 2) Product file direct to private Blob (skipped on retry after a
      //    successful upload whose create call failed).
      let storageKey = uploadedPathname;
      if (!storageKey) {
        if (!productFile) throw new Error("No product file selected");
        setStage("Uploading product file…");
        storageKey = await uploadProductFileToBlob({
          sellerId: profile.id,
          productName: name,
          fileType,
          file: productFile,
          onProgress: (percentage) => setUploadProgress(percentage),
        });
        setUploadedPathname(storageKey);
        setUploadProgress(null);
      }

      // 3) Create the product (server forces pending + validates category).
      setStage("Creating product…");
      const tagList = tags.split(",").map((t) => t.trim()).filter(Boolean);
      await apiPost<ApiSuccess<unknown>>("/api/products", {
        name: name.trim(),
        description: description.trim(),
        ...(shortDescription.trim() ? { shortDescription: shortDescription.trim() } : {}),
        ...(imageUrls.length ? { images: imageUrls } : {}),
        categoryId,
        price: Number(price),
        ...(discountPrice.trim() ? { discountPrice: Number(discountPrice) } : {}),
        ...(tagList.length ? { tags: tagList } : {}),
        fileType: fileType.trim(),
        fileSize: productFile?.size ?? 1,
        storageKey,
      });

      toast.success("Product submitted", {
        description: "It is pending admin review and will appear once approved.",
      });
      router.push("/dashboard/seller");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not create the product. Please try again.";
      setFormError(
        uploadedPathname
          ? `${message} (Your uploaded file is kept — fixing the issue and resubmitting will not re-upload it.)`
          : message,
      );
      toast.error(message);
    } finally {
      setStage(null);
      setUploadProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Add a product</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Submissions go to admin review first — once approved, your product appears in the
          marketplace and starts selling.
        </p>
      </div>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Product details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void onSubmit(e)} className="space-y-5" noValidate>
            <div className="space-y-2">
              <Label htmlFor="productName">Product name</Label>
              <Input
                id="productName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={200}
                disabled={busy}
                placeholder="e.g. Aurora Dashboard UI Kit"
                aria-invalid={Boolean(fieldErrors.name)}
              />
              {fieldErrors.name ? <p className="text-sm text-destructive">{fieldErrors.name}</p> : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="shortDescription">Short description (optional)</Label>
              <Input
                id="shortDescription"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                maxLength={300}
                disabled={busy}
                placeholder="One line shown in listings"
                aria-invalid={Boolean(fieldErrors.shortDescription)}
              />
              {fieldErrors.shortDescription ? (
                <p className="text-sm text-destructive">{fieldErrors.shortDescription}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Full description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                disabled={busy}
                placeholder="What's included, how it's organised, licensing…"
                aria-invalid={Boolean(fieldErrors.description)}
              />
              {fieldErrors.description ? (
                <p className="text-sm text-destructive">{fieldErrors.description}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                {categoriesQuery.isPending ? (
                  <Skeleton className="h-10 w-full" />
                ) : (
                  <select
                    id="category"
                    className={productSelectClass}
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
                  </select>
                )}
                {fieldErrors.categoryId ? (
                  <p className="text-sm text-destructive">{fieldErrors.categoryId}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="fileType">File type</Label>
                <Input
                  id="fileType"
                  value={fileType}
                  onChange={(e) => setFileType(e.target.value)}
                  maxLength={50}
                  disabled={busy}
                  placeholder="e.g. zip"
                  aria-invalid={Boolean(fieldErrors.fileType)}
                />
                {fieldErrors.fileType ? (
                  <p className="text-sm text-destructive">{fieldErrors.fileType}</p>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="price">Price (USD)</Label>
                <Input
                  id="price"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  disabled={busy}
                  placeholder="49.00"
                  aria-invalid={Boolean(fieldErrors.price)}
                />
                {fieldErrors.price ? <p className="text-sm text-destructive">{fieldErrors.price}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="discountPrice">Discount price (optional)</Label>
                <Input
                  id="discountPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={discountPrice}
                  onChange={(e) => setDiscountPrice(e.target.value)}
                  disabled={busy}
                  placeholder="Lower than price"
                  aria-invalid={Boolean(fieldErrors.discountPrice)}
                />
                {fieldErrors.discountPrice ? (
                  <p className="text-sm text-destructive">{fieldErrors.discountPrice}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tags">Tags (comma-separated, optional)</Label>
              <Input
                id="tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                disabled={busy}
                placeholder="dashboard, admin, ui kit"
                aria-invalid={Boolean(fieldErrors.tags)}
              />
              {fieldErrors.tags ? <p className="text-sm text-destructive">{fieldErrors.tags}</p> : null}
            </div>

            {/* Product file */}
            <div className="space-y-2">
              <Label>Product file</Label>
              <input
                ref={productFileRef}
                type="file"
                className="sr-only"
                aria-label="Product file"
                disabled={busy}
                onChange={(e) => {
                  onProductFileSelected(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed px-4 py-4">
                <FileArchive className="size-8 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  {uploadedPathname ? (
                    <p className="truncate text-sm font-medium">
                      Uploaded — ready to submit{" "}
                      <span className="font-normal text-muted-foreground">
                        ({productFile ? `${productFile.name} · ` : ""}
                        {productFile ? formatBytes(productFile.size) : "kept on retry"})
                      </span>
                    </p>
                  ) : productFile ? (
                    <p className="truncate text-sm font-medium">
                      {productFile.name}{" "}
                      <span className="font-normal text-muted-foreground">
                        · {formatBytes(productFile.size)}
                      </span>
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      The file buyers receive after purchase (max {formatBytes(MAX_PRODUCT_FILE_BYTES)}).
                      It uploads directly to private storage.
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
                  {productFile || uploadedPathname ? "Replace file" : "Choose file"}
                </Button>
              </div>
              {fieldErrors.productFile ? (
                <p className="text-sm text-destructive">{fieldErrors.productFile}</p>
              ) : null}
            </div>

            {/* Thumbnail (cover image) */}
            <div className="space-y-2">
              <Label>Thumbnail image (cover, required)</Label>
              <input
                ref={thumbnailRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                className="sr-only"
                aria-label="Thumbnail image"
                disabled={busy}
                onChange={(e) => {
                  void onThumbnailSelected(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed px-4 py-4">
                {thumbnailUrl ? (
                  <span className="relative block size-24 overflow-hidden rounded-xl border">
                    <Image src={thumbnailUrl} alt="Product thumbnail" fill sizes="96px" className="object-cover" />
                  </span>
                ) : (
                  <ImagePlus className="size-8 text-muted-foreground" aria-hidden />
                )}
                <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                  The cover shown in listings and search results. Large images are compressed automatically.
                </p>
                {thumbnailFile ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      if (thumbnailUrl) URL.revokeObjectURL(thumbnailUrl);
                      setThumbnailFile(null);
                      setThumbnailUrl(null);
                    }}
                  >
                    Remove
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => thumbnailRef.current?.click()}
                  >
                    Choose thumbnail
                  </Button>
                )}
              </div>
              {fieldErrors.thumbnail ? (
                <p className="text-sm text-destructive">{fieldErrors.thumbnail}</p>
              ) : null}
            </div>

            {/* Preview images */}
            <div className="space-y-2">
              <Label>Preview images (optional, up to {MAX_PREVIEW_IMAGES})</Label>
              <input
                ref={previewsRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                multiple
                className="sr-only"
                aria-label="Preview images"
                disabled={busy}
                onChange={(e) => {
                  void onPreviewsSelected(e.target.files);
                  e.target.value = "";
                }}
              />
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed px-4 py-4">
                <ImagePlus className="size-8 text-muted-foreground" aria-hidden />
                <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                  Screenshots shown on the product page. Large images are compressed automatically.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy || previews.files.length >= MAX_PREVIEW_IMAGES}
                  onClick={() => previewsRef.current?.click()}
                >
                  Add images
                </Button>
              </div>
              {previews.urls.length > 0 ? (
                <div className="flex flex-wrap gap-3">
                  {previews.urls.map((url, index) => (
                    <span key={url} className="relative block size-24 overflow-hidden rounded-xl border">
                      <Image src={url} alt={`Preview ${index + 1}`} fill sizes="96px" className="object-cover" />
                      <button
                        type="button"
                        aria-label={`Remove preview ${index + 1}`}
                        disabled={busy}
                        onClick={() => previews.removeAt(index)}
                        className="absolute top-1 right-1 rounded-full bg-background/90 p-1 text-foreground shadow-sm transition-colors hover:bg-background disabled:opacity-50"
                      >
                        <X className="size-3.5" aria-hidden />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              {fieldErrors.previews ? (
                <p className="text-sm text-destructive">{fieldErrors.previews}</p>
              ) : null}
            </div>

            {formError ? (
              <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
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
                "Submit for review"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

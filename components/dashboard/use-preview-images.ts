"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";

import { compressProfileImage } from "@/lib/image-compression";
import { MAX_PREVIEW_IMAGES } from "@/lib/product-form";

export type AddPreviewsResult =
  | { ok: true }
  | { ok: false; kind: "limit" | "error"; error: string };

/**
 * Local preview-image state shared by the seller add/edit forms (B12):
 * compresses picked files client-side, keeps object URLs for thumbnails,
 * revokes them on removal. `existingCount` counts server-held images
 * (edit form) toward the cap; `limitMessage` lets each form keep its
 * own wording (field error on add, toast on edit). Compression failures
 * are toasted here (identical in both forms) and reported as kind "error".
 */
export function usePreviewImages(existingCount = 0, limitMessage?: string) {
  const [files, setFiles] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);

  const addFiles = useCallback(
    async (list: FileList | null): Promise<AddPreviewsResult> => {
      if (!list || list.length === 0) return { ok: true };
      const incoming = Array.from(list);
      if (existingCount + files.length + incoming.length > MAX_PREVIEW_IMAGES) {
        return {
          ok: false,
          kind: "limit",
          error:
            limitMessage ??
            `You can add up to ${MAX_PREVIEW_IMAGES} preview images.`,
        };
      }
      try {
        const compressed: File[] = [];
        for (const file of incoming) {
          compressed.push(await compressProfileImage(file));
        }
        setFiles((prev) => [...prev, ...compressed]);
        setUrls((prev) => [
          ...prev,
          ...compressed.map((f) => URL.createObjectURL(f)),
        ]);
        return { ok: true };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not use one of those images.";
        toast.error(message);
        return { ok: false, kind: "error", error: message };
      }
    },
    [existingCount, files.length, limitMessage],
  );

  const removeAt = useCallback((index: number) => {
    setUrls((prev) => {
      const url = prev[index];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, i) => i !== index);
    });
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  return { files, urls, addFiles, removeAt };
}

const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;
const MAX_DIMENSION = 1024;
const SMALL_PASSTHROUGH_TYPES = ["image/jpeg", "image/png", "image/webp"];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that image file"));
    img.src = src;
  });
}

/**
 * Compresses a profile photo before upload (D5: client compresses <4MB).
 * Small jpeg/png/webp files pass through untouched; everything else is
 * resized to at most 1024×1024 and re-encoded as JPEG (white background
 * for transparency). Always resolves well under the server's 4MB limit.
 */
export async function compressProfileImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file");
  }
  if (file.size > MAX_ORIGINAL_BYTES) {
    throw new Error("Image is too large (15MB max)");
  }
  if (
    file.type !== "image/gif" &&
    file.size <= 1024 * 1024 &&
    SMALL_PASSTHROUGH_TYPES.includes(file.type)
  ) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image compression is not supported here");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob) throw new Error("Could not compress that image");
    return new File([blob], "profile.jpg", {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

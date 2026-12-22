"use client";

import { useQuery } from "@tanstack/react-query";
import { Camera, ExternalLink, Lock } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAuthProfile } from "@/components/auth/auth-profile-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPatch, apiPost, ApiError } from "@/lib/api";
import { compressProfileImage } from "@/lib/image-compression";
import type { ApiSuccess, PublicSellerProfile, UserSummary } from "@/lib/types";

interface UploadResponse {
  success: boolean;
  message?: string;
  data: { url: string; displayUrl?: string | null; thumbUrl?: string | null };
}

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/**
 * Profile settings (C20 buyer, reused at C25 for the seller): name/phone/
 * bio/photo editable through the S7 whitelist (`PATCH /api/users/me`);
 * photo uploads go through the server-side ImgBB proxy (D5) after client
 * compression (C6 helper). Email, role, and status are locked display
 * fields — the server would strip them from the PATCH body anyway.
 * `variant="seller"` additionally shows the public storefront link and
 * approved-listing count (S7 public seller DTO).
 */
export function ProfileSettings({ variant = "buyer" }: { variant?: "buyer" | "seller" }) {
  const { status, profile, retry } = useAuthProfile();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const prefilledFor = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const publicSellerQuery = useQuery({
    queryKey: ["public-seller", profile?.id],
    enabled: variant === "seller" && Boolean(profile?.id),
    queryFn: () =>
      apiGet<ApiSuccess<PublicSellerProfile>>(`/api/users/sellers/${profile?.id}`),
    retry: false,
  });

  // Prefill once per signed-in user (the profile provider refetches on
  // navigation; don't clobber in-progress edits).
  useEffect(() => {
    if (profile && prefilledFor.current !== profile.id) {
      prefilledFor.current = profile.id;
      setName(profile.name ?? "");
      setPhone(profile.phone ?? "");
      setBio(profile.bio ?? "");
    }
  }, [profile]);

  if (status === "pending" || (status === "ready" && !profile)) {
    return (
      <div className="space-y-6" aria-busy>
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-96 w-full max-w-2xl" />
      </div>
    );
  }

  if (!profile) return null;

  const currentImage = photoPreviewUrl ?? (removePhoto ? null : (profile.image ?? null));
  const busy = saving || uploading;

  async function onPhotoSelected(file: File | undefined) {
    if (!file) return;
    try {
      const compressed = await compressProfileImage(file);
      setPhotoFile(compressed);
      setRemovePhoto(false);
      setPhotoPreviewUrl(URL.createObjectURL(compressed));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not use that image.");
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Name is required.");
      return;
    }
    if (trimmedName.length > 100) {
      setFormError("Name is too long (100 characters max).");
      return;
    }
    if (phone.trim().length > 30) {
      setFormError("Phone number is too long.");
      return;
    }
    if (bio.trim().length > 500) {
      setFormError("Bio is too long (500 characters max).");
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      let imageUrl: string | undefined;
      if (photoFile) {
        setUploading(true);
        const form = new FormData();
        form.append("image", photoFile);
        const uploaded = await apiPost<UploadResponse>("/api/uploads/imgbb", form);
        imageUrl = uploaded.data.url;
        setUploading(false);
      }
      await apiPatch<ApiSuccess<UserSummary>>("/api/users/me", {
        name: trimmedName,
        phone: phone.trim(),
        bio: bio.trim(),
        ...(imageUrl ? { image: imageUrl } : removePhoto ? { image: "" } : {}),
      });
      setPhotoFile(null);
      setPhotoPreviewUrl(null);
      setRemovePhoto(false);
      toast.success("Profile saved");
      retry();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not save your profile. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setUploading(false);
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your name, contact details, and photo as buyers and sellers see them.
        </p>
      </div>

      {variant === "seller" ? (
        <Card className="max-w-2xl">
          <CardContent className="flex flex-wrap items-center gap-4 px-6 py-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">Public storefront</p>
              <p className="truncate font-semibold">{profile.name ?? "Your store"}</p>
              <p className="text-xs text-muted-foreground">
                {publicSellerQuery.data
                  ? `${publicSellerQuery.data.data.productCount} approved ${publicSellerQuery.data.data.productCount === 1 ? "listing" : "listings"}`
                  : publicSellerQuery.isError
                    ? "Public profile unavailable right now"
                    : "Loading storefront info…"}
              </p>
            </div>
            <Link
              href={`/sellers/${profile.id}`}
              target="_blank"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ExternalLink aria-hidden />
              View public profile
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Profile details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void onSubmit(e)} className="space-y-5" noValidate>
            {/* Photo */}
            <div className="flex items-center gap-4">
              {currentImage ? (
                <Image
                  src={currentImage}
                  alt={profile.name ?? "Profile photo"}
                  width={72}
                  height={72}
                  className="size-18 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex size-18 shrink-0 items-center justify-center rounded-full bg-secondary text-lg font-bold text-primary">
                  {initialsFor(profile.name ?? "?") || "?"}
                </span>
              )}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="sr-only"
                  aria-label="Upload profile photo"
                  onChange={(e) => {
                    void onPhotoSelected(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera aria-hidden />
                    {photoFile ? "Change photo" : "Upload photo"}
                  </Button>
                  {(photoFile || profile.image) && !removePhoto ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="hover:text-destructive"
                      disabled={busy}
                      onClick={() => {
                        setPhotoFile(null);
                        setPhotoPreviewUrl(null);
                        setRemovePhoto(true);
                      }}
                    >
                      Remove photo
                    </Button>
                  ) : null}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  JPG, PNG, GIF, or WebP. Large images are compressed automatically.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="profileName">Name</Label>
              <Input
                id="profileName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                disabled={busy}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profilePhone">Phone (optional)</Label>
              <Input
                id="profilePhone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={30}
                disabled={busy}
                placeholder="e.g. +1 555 010 2030"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profileBio">Bio (optional)</Label>
              <Textarea
                id="profileBio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={4}
                maxLength={500}
                disabled={busy}
                placeholder="A line or two about you and what you buy."
              />
              <p className="text-xs text-muted-foreground">{bio.length}/500</p>
            </div>

            {/* Locked account fields */}
            <div className="grid gap-4 rounded-xl bg-secondary px-4 py-4 sm:grid-cols-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Lock className="size-3.5" aria-hidden /> Email
                </p>
                <p className="mt-1 truncate text-sm font-medium">{profile.email ?? "—"}</p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Lock className="size-3.5" aria-hidden /> Role
                </p>
                <div className="mt-1">
                  <Badge variant="outline" className="capitalize">
                    {profile.role}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Lock className="size-3.5" aria-hidden /> Status
                </p>
                <div className="mt-1">
                  <Badge variant={profile.status === "active" ? "default" : "destructive"}>
                    {profile.status}
                  </Badge>
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Email, role, and status are managed by PixelMart and can&apos;t be changed here.
            </p>

            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}

            <Button type="submit" size="lg" disabled={busy}>
              {uploading ? "Uploading photo…" : saving ? "Saving…" : "Save changes"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

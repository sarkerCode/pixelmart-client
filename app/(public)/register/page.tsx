"use client";

import { CheckCircle2, Globe, Loader2, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { signIn, signUp } from "@/lib/auth-client";
import { apiPatch, apiPost } from "@/lib/api";
import { compressProfileImage } from "@/lib/image-compression";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
    email: z
      .string()
      .trim()
      .min(1, "Email is required")
      .email("Enter a valid email address"),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters")
      .regex(/[A-Z]/, "Password must include at least one uppercase letter")
      .regex(/[a-z]/, "Password must include at least one lowercase letter"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type RegisterValues = z.infer<typeof registerSchema>;
type FieldErrors = Partial<Record<keyof RegisterValues | "photo", string>>;

interface UploadResponse {
  success: boolean;
  message?: string;
  data: { url: string };
}

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [success, setSuccess] = useState(false);
  const [photoWarning, setPhotoWarning] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function onPhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    setFieldErrors((prev) => ({ ...prev, photo: undefined }));
    if (!selected) {
      setPhoto(null);
      setPreviewUrl(null);
      return;
    }
    try {
      const compressed = await compressProfileImage(selected);
      setPhoto(compressed);
      setPreviewUrl(URL.createObjectURL(compressed));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not use that image";
      setPhoto(null);
      setPreviewUrl(null);
      setFieldErrors((prev) => ({ ...prev, photo: message }));
      toast.error(message);
      event.target.value = "";
    }
  }

  // Same Google flow as the login form (C7): first-time Google users get
  // an account created server-side, then land back on /login signed in,
  // where the login session effect resolves the role dashboard.
  async function onGoogleSignUp() {
    setFormError(null);
    setIsGoogleLoading(true);
    const { error } = await signIn.social({
      provider: "google",
      callbackURL: "/login",
    });
    if (error) {
      setIsGoogleLoading(false);
      const message = error.message ?? "Could not start Google sign-up";
      setFormError(message);
      toast.error(message);
    }
    // On success the browser redirects to Google; loading state persists.
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = registerSchema.safeParse({ name, email, password, confirmPassword });
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && !(field in errors)) {
          errors[field as keyof RegisterValues] = issue.message;
        }
      }
      setFieldErrors(errors);
      toast.error("Please fix the highlighted fields");
      return;
    }

    setIsSubmitting(true);
    try {
      // No role selector by design: Better Auth defaults role=buyer,
      // status=active server-side (input:false additionalFields, C5).
      const { error: signUpError } = await signUp.email({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (signUpError) {
        const message = signUpError.message ?? "Could not create your account";
        if (/already|exists/i.test(message)) {
          setFieldErrors({ email: "An account with this email already exists" });
        }
        setFormError(message);
        toast.error(message);
        return;
      }

      // Photo goes through the authenticated ImgBB proxy (S7) using the
      // just-created session, then onto the profile via PATCH /users/me.
      if (photo) {
        setIsUploadingPhoto(true);
        try {
          const form = new FormData();
          form.append("image", photo);
          const uploaded = await apiPost<UploadResponse>("/api/uploads/imgbb", form);
          await apiPatch("/api/users/me", { image: uploaded.data.url });
        } catch {
          setPhotoWarning(true);
          toast.warning(
            "Account created, but your photo could not be uploaded. You can add it later from your profile.",
          );
        } finally {
          setIsUploadingPhoto(false);
        }
      }

      toast.success("Account created");
      setSuccess(true);
    } catch {
      const message = "Could not create your account. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col px-4 py-14">
        <Card>
          <CardHeader className="items-center text-center">
            <CheckCircle2 className="size-10 text-success" aria-hidden />
            <CardTitle className="pt-2 text-xl">Account created</CardTitle>
            <CardDescription>
              {photoWarning
                ? "Your account is ready — your photo could not be uploaded this time, but you can add it later from your profile."
                : "Welcome to PixelMart. Sign in to start exploring digital products."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login" className={cn(buttonVariants({ variant: "default" }), "w-full")}>
              Continue to sign in
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const fieldProps = (field: keyof FieldErrors) => ({
    "aria-invalid": fieldErrors[field] ? (true as const) : undefined,
    "aria-describedby": fieldErrors[field] ? `${field}-error` : undefined,
  });

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Create your account</CardTitle>
          <CardDescription>
            Register to buy and download digital products on PixelMart.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {formError ? (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          ) : null}

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={onGoogleSignUp}
            disabled={isGoogleLoading || isSubmitting}
          >
            {isGoogleLoading ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Globe aria-hidden />
            )}
            Continue with Google
          </Button>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or sign up with email
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={onSubmit} noValidate className="space-y-4">

            <div className="space-y-2">
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                name="name"
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={isSubmitting}
                {...fieldProps("name")}
              />
              {fieldErrors.name ? (
                <p id="name-error" className="text-sm text-destructive">{fieldErrors.name}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isSubmitting}
                {...fieldProps("email")}
              />
              {fieldErrors.email ? (
                <p id="email-error" className="text-sm text-destructive">{fieldErrors.email}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="photo">Profile photo (optional)</Label>
              <div className="flex items-center gap-3">
                {previewUrl ? (
                  // Blob-object preview of the compressed local file.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Profile photo preview"
                    className="size-14 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Upload className="size-5" aria-hidden />
                  </span>
                )}
                <Input
                  id="photo"
                  name="photo"
                  type="file"
                  accept="image/*"
                  onChange={onPhotoChange}
                  disabled={isSubmitting}
                  {...fieldProps("photo")}
                />
              </div>
              {fieldErrors.photo ? (
                <p id="photo-error" className="text-sm text-destructive">{fieldErrors.photo}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  JPG, PNG, GIF, or WebP. Large images are compressed automatically.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                {...fieldProps("password")}
              />
              {fieldErrors.password ? (
                <p id="password-error" className="text-sm text-destructive">{fieldErrors.password}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  At least 6 characters, including one uppercase and one lowercase letter.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={isSubmitting}
                {...fieldProps("confirmPassword")}
              />
              {fieldErrors.confirmPassword ? (
                <p id="confirmPassword-error" className="text-sm text-destructive">
                  {fieldErrors.confirmPassword}
                </p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting || isGoogleLoading}>
              {isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {isUploadingPhoto ? "Uploading photo..." : isSubmitting ? "Creating account..." : "Create account"}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

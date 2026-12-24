"use client";

import {
  BadgeCheck,
  Download,
  LayoutTemplate,
  Layers,
  MonitorSmartphone,
  Palette,
  Search,
  Shapes,
  ShieldCheck,
  Sparkles,
  Type,
  type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiGet } from "@/lib/api";
import { formatMoney } from "@/lib/cart";
import type { ApiSuccess, HomeFeeds } from "@/lib/types";
import { cn } from "@/lib/utils";

const POPULAR_SEARCHES = ["UI Kits", "Icons", "Templates", "Mockups"] as const;

interface AssetType {
  icon: LucideIcon;
  label: string;
  formats: string;
  tone: string;
}

const ASSET_TYPES: AssetType[] = [
  { icon: Layers, label: "UI Kits", formats: "Figma · XD · Sketch", tone: "bg-accent text-primary" },
  { icon: Shapes, label: "Icon Packs", formats: "SVG · PNG · ICO", tone: "bg-secondary text-primary" },
  { icon: LayoutTemplate, label: "Templates", formats: "HTML · Figma · PSD", tone: "bg-primary/10 text-primary" },
  { icon: Type, label: "Fonts", formats: "OTF · TTF · WOFF2", tone: "bg-accent text-primary" },
  { icon: Palette, label: "Graphics", formats: "AI · EPS · PNG", tone: "bg-secondary text-primary" },
  { icon: MonitorSmartphone, label: "Mockups", formats: "PSD · Figma", tone: "bg-primary/10 text-primary" },
];

const VALUE_PROPS: Array<{ icon: LucideIcon; label: string }> = [
  { icon: ShieldCheck, label: "Secure payments" },
  { icon: Download, label: "Instant downloads" },
  { icon: BadgeCheck, label: "Reviewed by moderators" },
];

export function Hero() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion() === true;
  const [query, setQuery] = useState("");

  // Real featured-product previews when the catalog has imagery; the
  // static asset-type tiles below remain the graceful fallback.
  const homeQuery = useQuery({
    queryKey: ["home"],
    queryFn: () => apiGet<ApiSuccess<HomeFeeds>>("/api/home"),
  });
  const previews = (homeQuery.data?.data.featured ?? [])
    .filter((product) => product.images.length > 0)
    .slice(0, 4);

  function goToExplore(rawQuery: string) {
    const trimmed = rawQuery.trim();
    router.push(trimmed ? `/explore?search=${encodeURIComponent(trimmed)}` : "/explore");
  }

  function onSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    goToExplore(query);
  }

  return (
    <section aria-labelledby="home-hero-heading" className="overflow-hidden">
      <div className="mx-auto grid w-full max-w-[1320px] items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
        <div>
          <Badge variant="secondary" className="gap-1.5">
            <Sparkles aria-hidden />
            Digital marketplace for creators
          </Badge>

          <h1
            id="home-hero-heading"
            className="mt-5 text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl"
          >
            Buy and sell premium <span className="text-primary">digital products</span>
          </h1>

          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Discover UI kits, icons, templates, fonts, and graphics from
            independent creators — and download them instantly after a
            secure checkout.
          </p>

          <form
            onSubmit={onSearchSubmit}
            role="search"
            aria-label="Search the marketplace"
            className="mt-7 flex max-w-xl items-center gap-2"
          >
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, creator, software, or type…"
              aria-label="Search products"
              className="h-12 flex-1 rounded-lg px-4 text-base"
            />
            <Button type="submit" size="lg" className="h-12 shrink-0 px-5">
              <Search aria-hidden />
              <span className="hidden sm:inline">Search</span>
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Popular:</span>
            {POPULAR_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => goToExplore(term)}
                className="rounded-full border bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {term}
              </button>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/explore" className={cn(buttonVariants({ size: "lg" }), "px-6")}>
              Explore marketplace
            </Link>
            <Link
              href="/become-seller"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "px-6")}
            >
              Become a Seller
            </Link>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {VALUE_PROPS.map((prop) => (
              <li key={prop.label} className="flex items-center gap-2">
                <prop.icon className="size-4 text-primary" aria-hidden />
                {prop.label}
              </li>
            ))}
          </ul>
        </div>

        <motion.div
          initial={shouldReduceMotion ? { y: 0 } : { y: 32 }}
          whileInView={{ y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.6, ease: "easeOut" }}
          className="grid grid-cols-2 gap-4"
          aria-label="Asset types available on PixelMart"
        >
          {previews.length > 0
            ? previews.map((product, index) => (
                <motion.div
                  key={product.id}
                  whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                  className={cn(
                    "overflow-hidden rounded-xl border bg-card shadow-sm",
                    index % 2 === 1 && "sm:mt-8",
                  )}
                >
                  <Link href={`/products/${product.id}`} className="block">
                    <div className="relative aspect-[4/3]">
                      <Image
                        src={product.images[0]!}
                        alt={product.name}
                        fill
                        sizes="(max-width: 1024px) 50vw, 320px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-4 py-3">
                      <span className="truncate text-sm font-semibold">{product.name}</span>
                      <span className="shrink-0 text-sm font-semibold text-primary">
                        {formatMoney(product.discountPrice ?? product.price)}
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))
            : ASSET_TYPES.map((asset, index) => (
            <motion.div
              key={asset.label}
              whileHover={shouldReduceMotion ? undefined : { y: -4 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
              className={cn(
                "overflow-hidden rounded-xl border bg-card shadow-sm",
                index % 2 === 1 && "sm:mt-8",
              )}
            >
              <div className={cn("flex aspect-[4/3] items-center justify-center", asset.tone)}>
                <asset.icon className="size-10" aria-hidden />
              </div>
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <span className="text-sm font-semibold">{asset.label}</span>
                <span className="truncate font-mono text-[11px] text-muted-foreground">
                  {asset.formats}
                </span>
              </div>
            </motion.div>
              ))}
        </motion.div>
      </div>
    </section>
  );
}

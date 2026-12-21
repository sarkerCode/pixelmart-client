import { ArrowRight, Store } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SellerCta() {
  return (
    <section
      aria-label="Become a seller"
      className="mx-auto w-full max-w-[1320px] px-4 pt-12 pb-16 sm:px-6 lg:px-8"
    >
      <div className="relative overflow-hidden rounded-xl bg-navy px-6 py-12 text-center text-white sm:px-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full bg-primary/25 blur-2xl"
        />
        <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-4">
          <span className="flex size-12 items-center justify-center rounded-lg bg-white/10">
            <Store className="size-6" aria-hidden />
          </span>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Turn your creative work into income
          </h2>
          <p className="text-white/70">
            Join PixelMart as a seller, upload your digital products once, and
            get paid 90% of every sale. Apply in minutes from your dashboard.
          </p>
          <Link
            href="/become-seller"
            className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "mt-2 px-6")}
          >
            Become a Seller
            <ArrowRight aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

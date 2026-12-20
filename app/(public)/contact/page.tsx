import type { Metadata } from "next";
import { Mail, ShoppingBag, Store } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Contact us
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Questions about an order, a download, or selling on PixelMart?
          Email us and we will get back to you.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="h-full">
          <CardHeader>
            <Mail className="size-6 text-primary" aria-hidden />
            <CardTitle className="pt-2">General support</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <CardDescription className="leading-relaxed">
              Account help, purchase questions, and anything else about using
              PixelMart.
            </CardDescription>
            <a
              href="mailto:support@pixelmart.com"
              className={cn(buttonVariants({ variant: "outline" }), "w-full")}
            >
              support@pixelmart.com
            </a>
          </CardContent>
        </Card>

        <Card className="h-full">
          <CardHeader>
            <ShoppingBag className="size-6 text-primary" aria-hidden />
            <CardTitle className="pt-2">Buyers</CardTitle>
          </CardHeader>
          <CardContent>
            <CardDescription className="leading-relaxed">
              Include your order details when you write about a purchase or a
              download problem so we can verify and fix it quickly.
            </CardDescription>
          </CardContent>
        </Card>

        <Card className="h-full">
          <CardHeader>
            <Store className="size-6 text-primary" aria-hidden />
            <CardTitle className="pt-2">Sellers</CardTitle>
          </CardHeader>
          <CardContent>
            <CardDescription className="leading-relaxed">
              Questions about listing a product, reviews, or payouts? Email
              support and mention your store name.
            </CardDescription>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

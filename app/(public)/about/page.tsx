import type { Metadata } from "next";
import { ShieldCheck, Sparkles, Wallet, type LucideIcon } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = { title: "About" };

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

const FEATURES: Feature[] = [
  {
    icon: Sparkles,
    title: "Digital products, instantly delivered",
    description:
      "Design assets, templates, graphics, and creative files are delivered as secure downloads the moment payment is confirmed — no shipping, no waiting.",
  },
  {
    icon: ShieldCheck,
    title: "Reviewed before they are listed",
    description:
      "Every product is reviewed before it appears in the marketplace, so buyers can shop with confidence and creators keep a level playing field.",
  },
  {
    icon: Wallet,
    title: "Fair earnings for creators",
    description:
      "Sellers keep 90% of every sale. PixelMart keeps a transparent 10% commission that funds the marketplace, payment processing, and support.",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          About PixelMart
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          PixelMart is a marketplace built for digital products and the
          creators who make them. Buyers discover and purchase design assets,
          templates, and creative files from independent sellers; sellers
          upload their work once and reach buyers everywhere.
        </p>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          We keep the experience simple on both sides: buyers get instant,
          secure downloads after purchase, and sellers get clear dashboards
          for their products, sales, and earnings.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => (
          <Card key={feature.title} className="h-full">
            <CardHeader>
              <feature.icon className="size-6 text-primary" aria-hidden />
              <CardTitle className="pt-2">{feature.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="leading-relaxed">
                {feature.description}
              </CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

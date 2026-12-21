import {
  BadgeCheck,
  Download,
  HeartHandshake,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface Reason {
  icon: LucideIcon;
  title: string;
  description: string;
}

const REASONS: Reason[] = [
  {
    icon: BadgeCheck,
    title: "Reviewed marketplace",
    description:
      "Every product is reviewed by moderators before it is listed, so buyers shop a curated catalog.",
  },
  {
    icon: ShieldCheck,
    title: "Secure payments",
    description:
      "Checkout is handled by Stripe; orders are only marked paid after the payment is verified on our server.",
  },
  {
    icon: Download,
    title: "Instant downloads",
    description:
      "Your files are waiting in your purchases the moment payment is confirmed — no shipping, no waiting.",
  },
  {
    icon: HeartHandshake,
    title: "Fair for creators",
    description:
      "Sellers keep 90% of every sale with a transparent 10% platform commission that keeps PixelMart running.",
  },
];

export function WhyPixelMart() {
  return (
    <section
      aria-label="Why PixelMart"
      className="mx-auto w-full max-w-[1320px] px-4 pt-12 sm:px-6 lg:px-8"
    >
      <h2 className="text-2xl font-bold tracking-tight">Why PixelMart</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        A marketplace built for digital products and the people who make them.
      </p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {REASONS.map((reason) => (
          <Card key={reason.title} className="h-full">
            <CardHeader>
              <reason.icon className="size-6 text-primary" aria-hidden />
              <CardTitle className="pt-2">{reason.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="leading-relaxed">
                {reason.description}
              </CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

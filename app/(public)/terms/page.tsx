import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of Service" };

const SECTIONS = [
  {
    title: "Accounts",
    body: "You are responsible for activity under your account and for keeping your credentials secure. You must provide accurate information when registering and may not impersonate another person or store.",
  },
  {
    title: "Products and sellers",
    body: "Sellers are responsible for the products they list, including descriptions, previews, file quality, and having the rights to sell them. PixelMart reviews submissions before they are listed and may remove listings that break these terms.",
  },
  {
    title: "Purchases and payments",
    body: "Prices are shown before checkout and are confirmed by our servers at purchase. Payment is processed by our payment provider; an order is only treated as paid once payment is verified by webhook. Sellers earn 90% of each sale, and PixelMart retains a 10% commission.",
  },
  {
    title: "Downloads and usage",
    body: "After a confirmed purchase you may download the product files associated with your order. Downloads are tied to your account and paid orders; sharing purchased files or accounts is not permitted.",
  },
  {
    title: "Reviews",
    body: "Only buyers who purchased a product may review it, and each buyer may review a given product once. Reviews must be honest and relevant. Sellers cannot review their own products.",
  },
  {
    title: "Changes and termination",
    body: "We may update these terms as the marketplace evolves and will post the current version here. Accounts that abuse the marketplace may be restricted or removed. Questions about these terms can be sent to support@pixelmart.com.",
  },
] as const;

export default function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Terms of Service
      </h1>
      <p className="mt-4 text-base leading-relaxed text-muted-foreground">
        By using PixelMart you agree to the terms below, which cover accounts,
        marketplace activity, purchases, and downloads.
      </p>

      <div className="mt-10 space-y-8">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <p className="mt-2 leading-relaxed text-muted-foreground">
              {section.body}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}

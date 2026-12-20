import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy" };

const SECTIONS = [
  {
    title: "Information we collect",
    body: "When you create an account we store your name, email address, and profile details you choose to add (such as a phone number, bio, and profile photo). When you place an order, we store the order items, amounts, and payment status needed to complete your purchase. Payment card details are processed by our payment provider and are never stored on PixelMart servers.",
  },
  {
    title: "How we use your information",
    body: "We use your information to operate accounts, process orders and payments, deliver downloads, show sellers their sales and earnings, prevent fraud and abuse, and communicate with you about your purchases and account. We do not sell your personal information.",
  },
  {
    title: "Product files and downloads",
    body: "Seller product files are stored privately and are only made available to buyers who have a paid order containing that product. Download access is checked on our servers for every request.",
  },
  {
    title: "Cookies and sessions",
    body: "We use cookies strictly to keep you signed in and to remember preferences such as your display theme. We do not use advertising trackers.",
  },
  {
    title: "Your choices",
    body: "You can update your profile information from your dashboard at any time. To request deletion of your account or its associated data, contact us at support@pixelmart.com and we will help you.",
  },
] as const;

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Privacy Policy
      </h1>
      <p className="mt-4 text-base leading-relaxed text-muted-foreground">
        This policy explains what information PixelMart collects, why we
        collect it, and the choices you have.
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

import { CreditCard, Download, Search } from "lucide-react";

const STEPS = [
  {
    icon: Search,
    title: "Explore",
    description: "Search and filter thousands of digital products by category, price, rating, and file type.",
  },
  {
    icon: CreditCard,
    title: "Checkout securely",
    description: "Pay with Stripe checkout. Prices are confirmed on our server before anything is charged.",
  },
  {
    icon: Download,
    title: "Download instantly",
    description: "Your files appear in your purchases right after payment and stay available in your dashboard.",
  },
];

export function HowItWorks() {
  return (
    <section
      aria-label="How it works"
      className="mx-auto w-full max-w-[1320px] px-4 pt-12 sm:px-6 lg:px-8"
    >
      <h2 className="text-2xl font-bold tracking-tight">How it works</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        From browsing to your download folder in three steps.
      </p>
      <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="relative flex h-full flex-col gap-3 rounded-xl border bg-card p-6"
          >
            <span className="absolute top-5 right-5 font-mono text-3xl font-bold text-primary/15">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="flex size-11 items-center justify-center rounded-lg bg-accent text-primary">
              <step.icon className="size-5" aria-hidden />
            </span>
            <h3 className="font-semibold">{step.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google"

import "./globals.css"
import { Providers } from "@/components/providers"
import { cn } from "@/lib/utils";

// Inter = primary sans (D4, variable font; headings use 650–750 weights via utilities).
// Geist Mono retained for numbers/code.
const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

function metadataBaseUrl(): URL {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000")
  } catch {
    return new URL("http://localhost:3000")
  }
}

export const metadata: Metadata = {
  metadataBase: metadataBaseUrl(),
  title: {
    default: "PixelMart — Digital Marketplace",
    template: "%s | PixelMart",
  },
  description:
    "PixelMart is a marketplace for digital products — design assets, templates, graphics, and creative files from independent creators.",
  applicationName: "PixelMart",
  keywords: [
    "digital marketplace",
    "UI kits",
    "icon packs",
    "templates",
    "fonts",
    "design assets",
  ],
  openGraph: {
    type: "website",
    siteName: "PixelMart",
    title: "PixelMart — Digital Marketplace",
    description:
      "Buy and sell digital products: UI kits, icon packs, templates, fonts and graphics from independent creators.",
  },
  twitter: {
    card: "summary_large_image",
    title: "PixelMart — Digital Marketplace",
    description:
      "Buy and sell digital products from independent creators on PixelMart.",
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased", fontMono.variable, "font-sans", inter.variable)}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

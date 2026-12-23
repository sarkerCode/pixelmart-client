import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Baseline security headers site-wide (B7). A Content-Security-Policy
  // is deliberately deferred: it needs testing against Stripe hosted
  // redirects, ImgBB images, and fonts before it can be tightened.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
  images: {
    // Product preview images are hosted on ImgBB (S7 proxy, C22 uploads);
    // Google OAuth avatars (Better Auth stores user.picture) come from
    // lh3.googleusercontent.com and are rendered via next/image too.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.ibb.co",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
}

export default nextConfig

import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    // Product preview images are hosted on ImgBB (S7 proxy, C22 uploads).
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.ibb.co",
      },
    ],
  },
}

export default nextConfig

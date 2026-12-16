import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the floating Next.js "N" dev indicator.
  devIndicators: false,
  experimental: {
    // Supplier invoice uploads (4 MB file + form overhead).
    serverActions: { bodySizeLimit: '4.5mb' },
  },
};

export default nextConfig;

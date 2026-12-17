import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the floating Next.js "N" dev indicator.
  devIndicators: false,
  experimental: {
    // Supplier invoice uploads (4 MB file + form overhead).
    serverActions: { bodySizeLimit: '4.5mb' },
    // Keep visited/prefetched pages in the browser for 30 s so moving between screens is instant.
    // Server actions call revalidatePath, which refreshes this cache after every save.
    staleTimes: { dynamic: 30, static: 30 },
  },
};

export default nextConfig;

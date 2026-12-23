import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          dev: process.env.NODE_ENV === "development",
          siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "",
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
          captcha: Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY),
        }),
      },
    ];
  },
  partialPrefetching: true,
  experimental: {
    // Product photo uploads from the admin panel (the browser shrinks them first; hard cap 4 MB).
    serverActions: { bodySizeLimit: "5mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

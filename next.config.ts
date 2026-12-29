import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { productionProblems } from "./src/lib/launch";
import { monitoringOrigin } from "./src/lib/monitoring";

// A production build without these would break the shop for customers, so it
// fails here instead: the previous deployment stays live.
const problems = productionProblems(process.env);
if (problems.length > 0) {
  throw new Error(`Not ready for production:\n- ${problems.join("\n- ")}`);
}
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
          monitoring: monitoringOrigin(process.env.NEXT_PUBLIC_SENTRY_DSN ?? ""),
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

// Source maps are uploaded only when the build has SENTRY_AUTH_TOKEN (with
// SENTRY_ORG and SENTRY_PROJECT); without it the build is the same as before.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: true,
  // The browser starts Sentry itself, lazily (src/lib/report-error.ts), and sends no traces.
  suppressOnRouterTransitionStartWarning: true,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});

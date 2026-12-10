import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Resume uploads (max 4 MB file) for ATS analysis; Vercel caps bodies at 4.5 MB.
    serverActions: { bodySizeLimit: "4.3mb" },
  },
  // Headless Chromium for PDF export must not be bundled.
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  outputFileTracingIncludes: {
    "/api/resumes/**": [
      "./node_modules/@sparticuz/chromium/bin/**",
      "./node_modules/@fontsource/readex-pro/*.css",
      "./node_modules/@fontsource/readex-pro/files/*-{arabic,latin,latin-ext}-{400,600,700}-normal.woff2",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;

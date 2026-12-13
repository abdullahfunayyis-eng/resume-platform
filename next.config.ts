import type { NextConfig } from "next";
import { AD_CSP, AD_PATHS, adsConfig } from "./src/lib/ads";

const isDev = process.env.NODE_ENV !== "production";
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

/**
 * Content-Security-Policy: only our own origin plus Supabase. Inline scripts are
 * needed by Next.js hydration (no per-request nonce, so pages stay cacheable);
 * no third-party scripts, frames, objects or form targets are allowed.
 */
function buildCsp(withAds: boolean) {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${withAds ? ` ${AD_CSP.script}` : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${withAds ? ` ${AD_CSP.img}` : ""}`,
    "font-src 'self' data:",
    `connect-src 'self'${supabaseOrigin ? ` ${supabaseOrigin} ${supabaseOrigin.replace("https://", "wss://")}` : ""}${withAds ? ` ${AD_CSP.connect}` : ""}`,
    "frame-ancestors 'none'",
    withAds ? `frame-src ${AD_CSP.frame}` : "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
const csp = buildCsp(false);

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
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
    const rules = [{ source: "/:path*", headers: securityHeaders }];
    // Ads (when configured) may load on public content pages only; a later rule overrides the CSP there.
    if (adsConfig()) {
      const adCsp = [{ key: "Content-Security-Policy", value: buildCsp(true) }];
      for (const p of AD_PATHS) rules.push({ source: `/:lang(ar|en)${p}`, headers: adCsp });
    }
    return rules;
  },
};

export default nextConfig;

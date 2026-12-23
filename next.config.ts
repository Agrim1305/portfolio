import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Security headers applied to every route. Production stays strict; dev needs
// 'unsafe-eval' because Next.js/React use eval() for fast refresh and debug
// tooling. Production builds never use eval(), so the live site is locked down.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // AVIF first: noticeably smaller photos on the first load, WebP for the
  // browsers that can't take it.
  images: { formats: ["image/avif", "image/webp"] },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Projects taken off the site; their old case study links land on the home
  // page.
  async redirects() {
    return ["speech-to-text-service", "virtual-restaurant-simulator", "gps-tracker-dashboard"].map((slug) => ({
      source: `/projects/${slug}`,
      destination: "/",
      permanent: true,
    }));
  },
};

export default nextConfig;
import type { NextConfig } from "next";
import createMDX from "@next/mdx";
import { assertDataSourceAllowed } from "./src/lib/env/data-source";

// Fails the build and the server on demo data unless it is asked for, and always on a production deployment.
assertDataSourceAllowed();

// Pages are prerendered, so scripts can't carry a per-request nonce (Next.js CSP guide, "Without Nonces").
// shortcut: 'unsafe-inline' for Next's own inline scripts, replace with hashes (experimental SRI) before launch.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Browsers ignore this over http. Subdomains and preload wait for the domain decision (Q-03).
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(), microphone=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  // Trainer invitations already sent carry the old address. The query string, and so the token, comes along.
  redirects: async () => [{ source: "/admin/trainer-invite", destination: "/trainer/invite", permanent: false }],
  images: {
    // AVIF first, then WebP (PERFORMANCE § Images).
    formats: ["image/avif", "image/webp"],
    qualities: [75],
    // Licensed placeholder photography, listed in src/content/placeholders.json (CONTENT-PLACEHOLDERS).
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com", pathname: "/photo-*" }],
  },
};

// Blog articles are .mdx files imported by src/content/blog/index.ts [A-26, C-45]; routes stay .tsx.
export default createMDX()(nextConfig);

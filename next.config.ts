import type { NextConfig } from "next";
import createMDX from "@next/mdx";
import { assertDataSourceAllowed } from "./src/lib/env/data-source";

// Fails the build on a production deployment while demo data is the only data source.
assertDataSourceAllowed();

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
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

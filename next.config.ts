import type { NextConfig } from "next";
import { assertDataSourceAllowed } from "./src/lib/env/data-source";

// Fails the build on a production deployment while demo data is the only data source.
assertDataSourceAllowed();

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;

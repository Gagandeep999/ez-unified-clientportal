import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Keep the generated Data Connect admin SDK on the server and outside the bundle.
  serverExternalPackages: ["@dataconnect/admin-generated"],
};

export default nextConfig;

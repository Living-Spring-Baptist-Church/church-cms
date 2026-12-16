import { createSecurityHeaderRoutes } from "@lbc/config/security-headers";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@lbc/ui"],
  poweredByHeader: false,
  // Member photos are at most 2 MiB (LBC-63); the default 1 MB server action body is too small.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  headers: () => createSecurityHeaderRoutes(),
};

export default nextConfig;

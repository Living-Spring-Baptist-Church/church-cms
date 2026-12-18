import { createSecurityHeaderRoutes } from "@lbc/config/security-headers";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@lbc/ui"],
  poweredByHeader: false,
  headers: () => createSecurityHeaderRoutes(),
  // Covers a 2 MiB member photo (LBC-63) and a 1 MiB church logo (LBC-23), over the 1 MB default.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;

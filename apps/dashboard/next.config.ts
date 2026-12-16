import { createSecurityHeaderRoutes } from "@lbc/config/security-headers";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@lbc/ui"],
  poweredByHeader: false,
  headers: () => createSecurityHeaderRoutes(),
  // A church logo may be 1 MiB (LBC-23), over the 1 MB default for a server action body.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
};

export default nextConfig;

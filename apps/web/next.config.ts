import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@lowgear/db", "@lowgear/ordering", "@lowgear/ui"],
  allowedDevOrigins: ["*.localhost"],
  poweredByHeader: false,
};

export default config;

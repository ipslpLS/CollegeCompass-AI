import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep `next dev` output separate from `next build` output so their generated
  // route validators cannot write to the same file at the same time.
  distDir: process.env.NODE_ENV === "production" ? ".next-build" : ".next-artifacts",
  typedRoutes: true,
};

export default nextConfig;

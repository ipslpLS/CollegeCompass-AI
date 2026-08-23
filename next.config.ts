import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep development artifacts separate locally. Production builds use Next's
  // default `.next` directory, which is the directory Vercel deploys.
  ...(process.env.NODE_ENV === "development" ? { distDir: ".next-artifacts" } : {}),
  typedRoutes: true,
};

export default nextConfig;

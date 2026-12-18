import type { NextConfig } from "next";

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/scope", destination: "/workspace", permanent: true },
      { source: "/scope/:path*", destination: "/workspace", permanent: true },
      { source: "/briefs", destination: "/projects", permanent: true },
      { source: "/briefs/:path*", destination: "/projects", permanent: true },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: false,
  output: "standalone",
  async rewrites() {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: "/oauth2/:path*",
        destination: `${backendUrl}/oauth2/:path*`,
      },
      {
        source: "/profiles/:path*",
        destination: `${backendUrl}/profiles/:path*`,
      },
    ];
  },
};

export default nextConfig;

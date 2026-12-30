import type { NextConfig } from "next";

const noIndexHeader = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      { source: "/admin/:path*", headers: noIndexHeader },
      { source: "/client/:path*", headers: noIndexHeader },
      { source: "/employee/:path*", headers: noIndexHeader },
      { source: "/mentor/:path*", headers: noIndexHeader },
      { source: "/student/:path*", headers: noIndexHeader },
      { source: "/dashboard/:path*", headers: noIndexHeader },
      { source: "/business/:path*", headers: noIndexHeader },
      { source: "/login", headers: noIndexHeader },
      { source: "/activate", headers: noIndexHeader },
      { source: "/forgot-password", headers: noIndexHeader },
      { source: "/reset-password", headers: noIndexHeader },
      { source: "/careers/apply/:path*", headers: noIndexHeader },
      { source: "/certificate-application/status", headers: noIndexHeader },
      { source: "/internship-apply", headers: noIndexHeader },
    ];
  },
  async rewrites() {
    const backendUrl =
      process.env.BACKEND_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://localhost:5000/api/v1";

    const target = backendUrl.endsWith("/api/v1")
      ? backendUrl
      : `${backendUrl.replace(/\/$/, "")}/api/v1`;

    const backendBase = target.replace(/\/api\/v1\/?$/, "");

    return [
      {
        source: "/api/v1/:path*",
        destination: `${target}/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${backendBase}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;

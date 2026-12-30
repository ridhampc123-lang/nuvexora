import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/",
          "/client",
          "/client/",
          "/employee",
          "/employee/",
          "/mentor",
          "/mentor/",
          "/student",
          "/student/",
          "/dashboard",
          "/dashboard/",
          "/business",
          "/business/",
          "/api/",
          "/login",
          "/activate",
          "/forgot-password",
          "/reset-password",
          "/careers/apply/",
          "/certificate-application/status",
          "/internship-apply",
        ],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}

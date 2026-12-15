import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

const routes = [
  "/",
  "/about",
  "/services",
  "/technologies",
  "/industries",
  "/portfolio",
  "/case-studies",
  "/careers",
  "/career-assistance",
  "/blog",
  "/contact",
  "/book-consultation",
  "/privacy-policy",
  "/terms",
  "/refund-policy",
  "/data-deletion",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return routes.map((route) => ({
    url: `${siteConfig.url}${route}`,
    lastModified,
  }));
}
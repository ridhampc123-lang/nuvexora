import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getAllServiceSlugs } from "@/data/services-data";
import { blogPosts } from "@/data/blog";

const STATIC_LAST_MODIFIED = new Date("2026-12-30T00:00:00.000Z");

const staticRoutes: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "", changeFrequency: "weekly", priority: 1.0 },
  { path: "/services", changeFrequency: "weekly", priority: 0.9 },
  { path: "/about", changeFrequency: "monthly", priority: 0.8 },
  { path: "/industries", changeFrequency: "monthly", priority: 0.8 },
  { path: "/technologies", changeFrequency: "monthly", priority: 0.8 },
  { path: "/portfolio", changeFrequency: "weekly", priority: 0.8 },
  { path: "/case-studies", changeFrequency: "weekly", priority: 0.8 },
  { path: "/blog", changeFrequency: "weekly", priority: 0.85 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.8 },
  { path: "/book-consultation", changeFrequency: "monthly", priority: 0.85 },
  { path: "/careers", changeFrequency: "weekly", priority: 0.7 },
  { path: "/career-assistance", changeFrequency: "monthly", priority: 0.6 },
  { path: "/verify", changeFrequency: "monthly", priority: 0.4 },
  { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
  { path: "/refund-policy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/data-deletion", changeFrequency: "yearly", priority: 0.3 },
];

async function fetchDynamicSlugs(endpoint: string): Promise<Array<{ slug: string; updatedAt?: string }>> {
  const backendBase =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:5000/api/v1";

  if (!backendBase || backendBase.includes("localhost")) {
    return [];
  }

  const cleanBase = backendBase.endsWith("/api/v1")
    ? backendBase
    : `${backendBase.replace(/\/$/, "")}/api/v1`;

  try {
    const res = await fetch(`${cleanBase}${endpoint}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return [];
    const json = await res.json();
    const items = Array.isArray(json?.data) ? json.data : [];
    return items
      .filter((item: { slug?: string }) => typeof item?.slug === "string" && item.slug.length > 0)
      .map((item: { slug: string; updatedAt?: string; publishedAt?: string }) => ({
        slug: item.slug,
        updatedAt: item.updatedAt || item.publishedAt,
      }));
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${siteConfig.url}${route.path}`,
    lastModified: STATIC_LAST_MODIFIED,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const serviceSlugs = getAllServiceSlugs();
  for (const slug of serviceSlugs) {
    entries.push({
      url: `${siteConfig.url}/services/${slug}`,
      lastModified: STATIC_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.85,
    });
  }

  const seenBlogSlugs = new Set<string>();
  for (const post of blogPosts) {
    seenBlogSlugs.add(post.slug);
    const parsedDate = post.updatedAt || post.publishedAt;
    entries.push({
      url: `${siteConfig.url}/blog/${post.slug}`,
      lastModified: parsedDate ? new Date(parsedDate) : STATIC_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.75,
    });
  }

  const [dbBlogs, dbCaseStudies] = await Promise.all([
    fetchDynamicSlugs("/blogs"),
    fetchDynamicSlugs("/public/case-studies"),
  ]);

  for (const blog of dbBlogs) {
    if (!seenBlogSlugs.has(blog.slug)) {
      entries.push({
        url: `${siteConfig.url}/blog/${blog.slug}`,
        lastModified: blog.updatedAt ? new Date(blog.updatedAt) : STATIC_LAST_MODIFIED,
        changeFrequency: "monthly",
        priority: 0.75,
      });
    }
  }

  for (const cs of dbCaseStudies) {
    entries.push({
      url: `${siteConfig.url}/case-studies/${cs.slug}`,
      lastModified: cs.updatedAt ? new Date(cs.updatedAt) : STATIC_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.75,
    });
  }

  return entries;
}

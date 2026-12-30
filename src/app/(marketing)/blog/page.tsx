import type { Metadata } from "next";
import { buildPageMetadata } from "@/config/seo";
import { blogPosts } from "@/data/blog";
import { BlogListingClient } from "@/components/blog/blog-listing-client";

export const metadata: Metadata = buildPageMetadata({
  title: "Software Engineering, AI & SaaS Blog",
  description:
    "Read practical guides on custom software development, website costs in India, AI automation, SaaS architecture, CRM systems, and Core Web Vitals optimization from Softverra Technologies.",
  path: "/blog",
  keywords: [
    "software engineering blog India",
    "AI automation guides",
    "SaaS development guide",
    "website development cost India",
  ],
});

export default function BlogPage() {
  return <BlogListingClient initialPosts={blogPosts} />;
}

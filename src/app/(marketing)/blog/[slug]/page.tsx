import type { Metadata } from "next";
import { blogPosts, getStaticBlogBySlug } from "@/data/blog";
import { BlogDetailClient } from "@/components/blog/blog-detail-client";
import { buildPageMetadata, createNoIndexMetadata, absoluteUrl } from "@/config/seo";
import { siteConfig } from "@/config/site";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function fetchDbBlogBySlug(slug: string) {
  const backendBase =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:5000/api/v1";

  if (!backendBase || backendBase.includes("localhost")) {
    return null;
  }

  const cleanBase = backendBase.endsWith("/api/v1")
    ? backendBase
    : `${backendBase.replace(/\/$/, "")}/api/v1`;

  try {
    const res = await fetch(`${cleanBase}/blogs/${encodeURIComponent(slug)}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || null;
  } catch {
    return null;
  }
}

export async function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getStaticBlogBySlug(slug) || (await fetchDbBlogBySlug(slug));

  if (!post) {
    return createNoIndexMetadata(
      "Article Not Found",
      "The requested article could not be found."
    );
  }

  const authorName =
    typeof post.author === "string"
      ? post.author
      : post.author?.name || "Softverra Engineering Team";

  return buildPageMetadata({
    title: post.title,
    description: post.summary || post.excerpt || siteConfig.description,
    path: `/blog/${slug}`,
    keywords: Array.isArray(post.tags) ? post.tags : undefined,
    type: "article",
    publishedTime: post.publishedAt || post.createdAt,
    modifiedTime: post.updatedAt || post.publishedAt || post.createdAt,
    authors: [authorName],
  });
}

export default async function BlogDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const staticPost = getStaticBlogBySlug(slug);
  const resolvedPost = staticPost || (await fetchDbBlogBySlug(slug));

  const articleSchema = resolvedPost
    ? {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: resolvedPost.title,
        description: resolvedPost.summary || resolvedPost.excerpt || siteConfig.description,
        datePublished: resolvedPost.publishedAt || resolvedPost.createdAt || "2026-12-01",
        dateModified:
          resolvedPost.updatedAt ||
          resolvedPost.publishedAt ||
          resolvedPost.createdAt ||
          "2026-12-01",
        author: {
          "@type": "Organization",
          name:
            typeof resolvedPost.author === "string"
              ? resolvedPost.author
              : resolvedPost.author?.name || siteConfig.name,
          url: siteConfig.url,
        },
        publisher: {
          "@type": "Organization",
          name: siteConfig.name,
          url: siteConfig.url,
          logo: {
            "@type": "ImageObject",
            url: absoluteUrl("/logos/softverra-logo.png"),
          },
        },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": absoluteUrl(`/blog/${slug}`),
        },
      }
    : null;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: siteConfig.url,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Blog",
        item: absoluteUrl("/blog"),
      },
      ...(resolvedPost
        ? [
            {
              "@type": "ListItem",
              position: 3,
              name: resolvedPost.title,
              item: absoluteUrl(`/blog/${slug}`),
            },
          ]
        : []),
    ],
  };

  return (
    <>
      {articleSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <BlogDetailClient slug={slug} initialPost={staticPost} />
    </>
  );
}

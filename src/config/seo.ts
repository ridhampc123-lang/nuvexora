import type { Metadata } from "next";
import { siteConfig } from "@/config/site";

export const seoConfig = {
  title: {
    default: `${siteConfig.name} | Software Development & AI Solutions Company in India`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  canonical: siteConfig.url,
  openGraphImage: "/logos/softverra-logo.png",
  twitterCard: "summary_large_image" as const,
} as const;

export function absoluteUrl(path = "/"): string {
  if (!path || path === "/") return siteConfig.url;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${siteConfig.url}${normalized.replace(/\/+$/, "")}`;
}

export function createMetadata(overrides: Metadata = {}): Metadata {
  const gscVerification = process.env.NEXT_PUBLIC_GSC_VERIFICATION;

  return {
    metadataBase: new URL(siteConfig.url),
    title: seoConfig.title,
    description: seoConfig.description,
    alternates: { canonical: siteConfig.url },
    icons: {
      icon: "/icon.png",
      shortcut: "/favicon.ico",
      apple: "/apple-icon.png",
    },
    openGraph: {
      type: "website",
      locale: siteConfig.locale,
      url: siteConfig.url,
      siteName: siteConfig.name,
      title: seoConfig.title.default,
      description: seoConfig.description,
      images: [
        {
          url: seoConfig.openGraphImage,
          width: 1200,
          height: 630,
          alt: `${siteConfig.name} — Software Development & AI Solutions`,
        },
      ],
    },
    twitter: {
      card: seoConfig.twitterCard,
      title: seoConfig.title.default,
      description: seoConfig.description,
      images: [seoConfig.openGraphImage],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    ...(gscVerification
      ? {
          verification: {
            google: gscVerification,
          },
        }
      : {}),
    ...overrides,
  };
}

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  type?: "website" | "article";
  noIndex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
}

export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  type = "website",
  noIndex = false,
  publishedTime,
  modifiedTime,
  authors,
}: PageMetadataOptions): Metadata {
  const url = absoluteUrl(path);

  return {
    title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: url,
    },
    openGraph: {
      type,
      locale: siteConfig.locale,
      url,
      siteName: siteConfig.name,
      title: `${title} | ${siteConfig.name}`,
      description,
      images: [
        {
          url: seoConfig.openGraphImage,
          width: 1200,
          height: 630,
          alt: `${title} — ${siteConfig.name}`,
        },
      ],
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
      ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
      ...(type === "article" && authors ? { authors } : {}),
    },
    twitter: {
      card: seoConfig.twitterCard,
      title: `${title} | ${siteConfig.name}`,
      description,
      images: [seoConfig.openGraphImage],
    },
    robots: noIndex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
  };
}

export function createNoIndexMetadata(title: string, description?: string): Metadata {
  return {
    title,
    ...(description ? { description } : {}),
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
      },
    },
  };
}
